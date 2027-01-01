import "server-only";
import { ThinkingLevel } from "@google/genai";
import { results, WEEK_MS, type StudentRecord } from "./class-data";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { storedBody, type MessageStore, type NewMessage } from "./message-store";
import {
  absenceFacts,
  absenceText,
  fullText,
  greeting,
  isAttendanceLow,
  noticedFacts,
  problemWith,
  progressFacts,
  progressReason,
  shortDate,
  showPhone,
  whatsappLink,
  writingPrompt,
  writingSchema,
  type MessageRow,
  type ToWrite,
} from "./messages";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";
import type { Attendance, Lang, Message } from "./types";
import { storedVoices, voiceText, type VoiceStore } from "./voice";
import { numberProblem, type SendWhatsApp } from "./whatsapp";

// Nothing here checks the login, so only call it after requireTeacher().

type Text = { summary: string; tip: string };

export type MessageContext = {
  store: MessageStore;
  teacherName: string;
  className: string;
  siteUrl: string; // e.g. "https://ilm-bridge.vercel.app"
  write: (students: ToWrite[]) => Promise<Map<number, Text>>;
  voices: VoiceStore;
  /** Sends the free phone alerts. Gives back the ids of the messages that reached a phone. */
  alert?: (messages: MessageRow[], students: StudentRecord[]) => Promise<Set<string>>;
  speak: (text: string, language: Lang) => Promise<Buffer>;
  /** Only if the school has connected its own WhatsApp number. */
  whatsapp?: SendWhatsApp;
};

/** The student's numbers as they were on that day, so a message keeps the facts it was written from. */
function resultsOn(student: StudentRecord, date: string) {
  return results({
    ...student,
    attendance: student.attendance.filter((a) => a.date <= date),
    marks: student.marks.filter((m) => m.assessments.date <= date),
  });
}

function toMessage(
  row: MessageRow,
  student: StudentRecord,
  voiceUrl: string | null,
  { teacherName, className, siteUrl }: MessageContext,
): Message {
  const numbers = resultsOn(student, row.absence_date ?? todayInPakistan(new Date(row.created_at)));
  const parentLink = `${siteUrl}/p/${student.parent_token}`;
  const body = fullText(row, { teacherName, className }, parentLink);
  const noticed = row.noticed?.split("\n") ?? [];
  const approved = row.status === "approved" || row.status === "sent";
  return {
    id: row.id,
    studentId: student.id,
    studentName: student.name,
    parentName: student.parent_name ?? "",
    kind: row.kind,
    reason: row.absence_date ? `Absent on ${shortDate(row.absence_date)}` : (noticed[0] ?? progressReason(numbers)),
    writtenAt: row.created_at,
    language: row.language,
    body,
    greeting: greeting(row.kind, row.language, { teacherName, className }),
    summary: row.summary,
    tip: row.tip,
    signOff: teacherName,
    voiceUrl,
    status: row.status,
    facts: row.absence_date ? absenceFacts(row.absence_date, numbers) : [...noticedFacts(noticed), ...progressFacts(numbers)],
    phone: showPhone(student.parent_phone),
    waLink: approved ? whatsappLink(student.parent_phone, body) : null,
    parentLink,
    reply: row.reply ?? null,
    alerted: Boolean(row.alerted_at),
    whatsapp: row.wa_status ? { status: row.wa_status, error: row.wa_error ?? null } : null,
  };
}

/** Newest absences first, then in roll number order, so the list does not jump when one is approved. */
async function toMessages(rows: MessageRow[], students: StudentRecord[], context: MessageContext): Promise<Message[]> {
  const links = await context.voices.links(rows.flatMap((row) => row.audio_url ?? []));
  const byId = new Map(students.map((s) => [s.id, s]));
  return rows
    .flatMap((row) => {
      const student = byId.get(row.student_id);
      return student ? [{ row, student }] : [];
    })
    .sort(
      (a, b) =>
        (b.row.absence_date ?? "").localeCompare(a.row.absence_date ?? "") || a.student.roll_no - b.student.roll_no,
    )
    .map(({ row, student }) => toMessage(row, student, links.get(row.audio_url ?? "") ?? null, context));
}

export async function listMessages(context: MessageContext): Promise<Message[]> {
  const [rows, students] = await Promise.all([context.store.list(), context.store.students()]);
  return toMessages(rows, students, context);
}

// ---- Writing with AI ----

const BATCH = 5;
// With deeper thinking, the first one wrote the best Urdu and the most useful home tips in our tests.
const WRITERS = [...FAST_MODELS, BACKUP_MODELS[0]];

/** Asks Gemini for up to 5 messages at a time, in one language. Only messages that pass every check come back. */
export async function writeWithGemini(students: ToWrite[]): Promise<Map<number, Text>> {
  const written = new Map<number, Text>();
  let lastError: unknown;

  async function ask(batch: ToWrite[]) {
    try {
      const { messages } = await askGemini(writingSchema, [{ text: writingPrompt(batch) }], WRITERS, {
        thinking: ThinkingLevel.HIGH,
        timeoutMs: 40_000,
      });
      for (const student of batch) {
        const text = messages.find((m) => m.rollNo === student.rollNo);
        const problem = text ? problemWith(student, text) : "missing";
        if (text && !problem) written.set(student.rollNo, { summary: text.summary.trim(), tip: text.tip.trim() });
        else console.error(`Message for roll ${student.rollNo} not used: ${problem}`);
      }
    } catch (error) {
      lastError = error;
    }
  }

  const batches: ToWrite[][] = [];
  for (const language of ["ur", "en"]) {
    const group = students.filter((s) => s.language === language);
    for (let i = 0; i < group.length; i += BATCH) batches.push(group.slice(i, i + BATCH));
  }
  await Promise.all(batches.map((batch) => ask(batch)));

  // One more try for messages that failed a check, but not if Gemini itself did not answer.
  if (!lastError) {
    const missing = batches.map((batch) => batch.filter((s) => !written.has(s.rollNo))).filter((b) => b.length > 0);
    await Promise.all(missing.map((batch) => ask(batch)));
  }

  if (written.size === 0) throw lastError ?? new Error("No message passed the checks.");
  return written;
}

function factsFor(student: StudentRecord, language: Lang, noticed: string[] = []): ToWrite {
  const numbers = results(student);
  return {
    rollNo: student.roll_no,
    name: student.name,
    language,
    needsHelp: numbers.status !== "on_track",
    attendanceIsLow: isAttendanceLow(numbers),
    facts: [...progressFacts(numbers), ...noticedFacts(noticed)],
  };
}

/**
 * Writes progress messages as drafts. A student's old draft is replaced, so there is never a second one.
 * noticed: what the weekly check found, for each student id.
 */
export async function writeProgress(studentIds: string[], context: MessageContext, noticed = new Map<string, string[]>()): Promise<Message[]> {
  const { store } = context;
  const students = await store.students();
  const wanted = students.filter((s) => studentIds.includes(s.id) && s.marks.length > 0);
  if (wanted.length === 0) throw new Error("These students have no marks yet.");

  const texts = await context.write(wanted.map((s) => factsFor(s, s.preferred_language, noticed.get(s.id))));
  // Read after the slow writing, so a draft made meanwhile is replaced too.
  const existing = await store.list();
  const rows: MessageRow[] = [];
  const fresh: NewMessage[] = [];
  for (const student of wanted) {
    const text = texts.get(student.roll_no);
    if (!text) continue;
    const language = student.preferred_language;
    const reasons = noticed.get(student.id)?.join("\n") ?? null;
    const draft = existing.find((m) => m.student_id === student.id && m.kind === "progress" && m.status === "draft");
    const updated =
      draft && (await store.update(draft.id, ["draft"], { ...text, language, noticed: reasons, created_at: new Date().toISOString() }));
    if (updated) rows.push(updated);
    else fresh.push({ ...text, language, student_id: student.id, kind: "progress", absence_date: null, noticed: reasons });
  }
  rows.push(...(await store.add(fresh)));
  return toMessages(rows, students, context);
}

// ---- The teacher's decisions ----

async function findMessage(id: string, { store }: MessageContext): Promise<MessageRow> {
  const row = await store.find(id);
  if (!row) throw new Error("There is no such message.");
  return row;
}

async function change(
  id: string,
  from: MessageRow["status"][],
  patch: Partial<MessageRow>,
  context: MessageContext,
): Promise<Message> {
  const before = patch.audio_url === null ? await context.store.find(id) : null;
  const oldVoice = before?.audio_url;
  const row = await context.store.update(id, from, patch);
  if (!row) throw new Error("This message has changed. Open the page again.");
  // The parent must never hear the old text. A failed clean-up should not stop the teacher's work.
  if (oldVoice) await context.voices.remove(oldVoice).catch((error) => console.error(error));
  const [message] = await toMessages([row], await context.store.students(), context);
  return message;
}

/** Writes the same message again in this language. It becomes a draft. */
export async function rewriteIn(id: string, language: Lang, context: MessageContext): Promise<Message> {
  const row = await findMessage(id, context);
  const student = (await context.store.students()).find((s) => s.id === row.student_id);
  if (!student) throw new Error("There is no such student.");

  const draft = { language, status: "draft", audio_url: null } as const;
  if (row.absence_date) {
    const summary = absenceText(student.name, row.absence_date, language);
    return change(id, [row.status], { ...draft, summary, tip: null }, context);
  }
  const text = (await context.write([factsFor(student, language, row.noticed?.split("\n"))])).get(student.roll_no);
  if (!text) throw new Error("No message passed the checks.");
  return change(id, [row.status], { ...draft, ...text, created_at: new Date().toISOString() }, context);
}

/** Every edit makes it a draft again, so the teacher must approve the new text. */
export async function editMessage(
  id: string,
  summary: string,
  tip: string | null,
  context: MessageContext,
): Promise<Message> {
  const row = await findMessage(id, context);
  if (row.kind === "progress" && !tip) throw new Error("The home tip is empty.");
  const patch = { summary, tip: row.kind === "absence" ? null : tip, status: "draft", audio_url: null } as const;
  return change(id, [row.status], patch, context);
}

export async function approve(id: string, context: MessageContext): Promise<Message> {
  const [message] = await approveMany([id], context);
  if (!message) throw new Error("This message has changed. Open the page again.");
  return message;
}

/** Approves many drafts and alerts the parents' phones. One that was changed or deleted meanwhile is left out. */
export async function approveMany(ids: string[], context: MessageContext): Promise<Message[]> {
  const rows = (await Promise.all(ids.map((id) => context.store.update(id, ["draft"], { status: "approved" })))).flatMap((row) => row ?? []);
  const students = await context.store.students();
  const alerted = await context.alert?.(rows, students);
  const now = new Date().toISOString();
  return toMessages(rows.map((row) => (alerted?.has(row.id) ? { ...row, alerted_at: now } : row)), students, context);
}

/**
 * Sends approved messages from the school's own WhatsApp number. Gives back all of them.
 * One that could not be sent stays approved and says why, so the teacher can still open WhatsApp.
 */
export async function sendMany(ids: string[], context: MessageContext): Promise<Message[]> {
  const { store, whatsapp, siteUrl } = context;
  if (!whatsapp) throw new Error("WhatsApp is not connected.");
  const students = await store.students();
  const rows = await Promise.all(
    ids.map(async (id) => {
      const row = await store.find(id);
      const student = students.find((s) => s.id === row?.student_id);
      if (!row || !student || row.status !== "approved") return row;
      const problem = numberProblem(student.parent_phone);
      if (problem) return store.update(id, ["approved"], { wa_status: "failed", wa_error: problem });
      // Taken first, so two taps never send it twice.
      const taken = await store.update(id, ["approved"], { status: "sent", wa_status: "sending", wa_error: null });
      if (!taken) return store.find(id);
      const result = await whatsapp(student.parent_phone, taken, context, `${siteUrl}/p/${student.parent_token}`);
      return store.update(id, ["sent"], result.ok ? { wa_id: result.id, wa_status: "sent" } : { status: "approved", wa_status: "failed", wa_error: result.error });
    }),
  );
  return toMessages(rows.flatMap((row) => row ?? []), students, context);
}

/** The teacher has spoken to the parent who asked for it. */
export async function talked(id: string, context: MessageContext): Promise<Message> {
  const row = await findMessage(id, context);
  if (row.reply !== "talk") throw new Error("This parent did not ask to talk.");
  return change(id, ["approved", "sent"], { reply: "talked" }, context);
}

export const skip = (id: string, context: MessageContext) =>
  change(id, ["draft", "approved", "sent"], { status: "skipped", audio_url: null }, context);

/** Only an approved message can be opened in WhatsApp. */
export const opened = (id: string, context: MessageContext) =>
  change(id, ["approved", "sent"], { status: "sent" }, context);

/**
 * Makes the voice note of an approved message, and gives back the message with voiceUrl.
 * The parent plays it on their page.
 */
export async function makeVoiceNote(id: string, context: MessageContext): Promise<Message> {
  const { store, voices, speak } = context;
  const row = await findMessage(id, context);
  if (row.status !== "approved" && row.status !== "sent") throw new Error("Approve the message first.");

  // Made already: just give it back, unless its file is gone.
  if (row.audio_url && (await voices.links([row.audio_url])).size > 0) {
    const [message] = await toMessages([row], await store.students(), context);
    return message;
  }

  const path = await voices.save(id, await speak(voiceText(row, context), row.language));
  try {
    // The teacher may have edited the text while the voice was being made.
    const now = await findMessage(id, context);
    if (now.summary !== row.summary || now.tip !== row.tip) throw new Error("This message has changed. Open the page again.");
    return await change(id, ["approved", "sent"], { audio_url: path }, context);
  } catch (error) {
    await voices.remove(path).catch((e) => console.error(e));
    throw error;
  }
}

// ---- Absence alerts ----

/**
 * Prepares one draft alert for each absent student, right after attendance is saved.
 * Saving the same day again never makes a second alert. If a student was not absent after all, the unsent alert is removed.
 */
export async function updateAbsenceAlerts(
  classId: string,
  date: string,
  saved: { studentId: string; value: number | Attendance }[],
): Promise<void> {
  const db = createDb();
  const notAbsent = saved.filter((r) => r.value !== "absent").map((r) => r.studentId);
  if (notAbsent.length > 0) {
    const { data, error } = await db
      .from("messages")
      .delete()
      .eq("absence_date", date)
      .in("student_id", notAbsent)
      .neq("status", "sent")
      .select("audio_url");
    if (error) throw new Error(`Could not update the absence alerts: ${error.message}`);
    for (const { audio_url } of data ?? []) {
      if (audio_url) await storedVoices().remove(audio_url).catch((e) => console.error(e));
    }
  }

  // No alerts for old registers that are added later.
  const isRecent = Date.now() - Date.parse(date) < WEEK_MS;
  const absent = saved.filter((r) => r.value === "absent").map((r) => r.studentId);
  if (!isRecent || absent.length === 0) return;

  const students = await db
    .from("students")
    .select("id, name, preferred_language")
    .eq("class_id", classId)
    .in("id", absent);
  if (students.error) throw new Error(`Could not read the absent students: ${students.error.message}`);

  const { error } = await db.from("messages").upsert(
    students.data.map((s) => {
      const text = { summary: absenceText(s.name, date, s.preferred_language), tip: null };
      return {
        ...text,
        body: storedBody(text),
        student_id: s.id,
        language: s.preferred_language,
        kind: "absence",
        absence_date: date,
      };
    }),
    { onConflict: "student_id,absence_date", ignoreDuplicates: true },
  );
  if (error) throw new Error(`Could not prepare the absence alerts: ${error.message}`);
}
