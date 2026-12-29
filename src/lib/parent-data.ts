import "server-only";
import type { CalendarEvent } from "./calendar";
import { readParentEvents } from "./calendar-data";
import { DAYS_SHOWN, topicKey, WEAK_BELOW, weeklyMarks } from "./calculate";
import { results, STUDENT_COLUMNS, WEEK_MS, type StudentRecord } from "./class-data";
import { readUnpaidFees } from "./fee-data";
import type { ParentFee } from "./fees";
import type { MessageRow } from "./messages";
import { todayInPakistan } from "./register";
import type { Notice, StudyNote } from "./share";
import { readNotes, readNotices } from "./share-data";
import { createDb } from "./supabase/server";
import { toTimetable, type Timetable } from "./timetable";
import type { ParentPage, ParentUpdate, Topic } from "./types";
import { storedVoices } from "./voice";

// Nothing here checks who is reading, so only call it after parentAccess() in parent-access.ts.
// Only what the parent should see leaves this file.

type ApprovedMessage = Pick<MessageRow, "id" | "reply" | "language" | "summary" | "tip" | "audio_url" | "absence_date"> & { approved_at?: string | null };

const UPDATES_SHOWN = 3;
const EVENTS_SHOWN = 4;

/** The alert stays on the page for a week, and goes away if the teacher corrects the attendance. */
function isCurrent(alert: ApprovedMessage, student: StudentRecord): boolean {
  const { absence_date: date } = alert;
  return date !== null
    && Date.now() - Date.parse(date) < WEEK_MS
    && student.attendance.some((a) => a.date === date && a.status === "absent");
}

/** Earlier messages and missed days, newest first. The day in the absence alert is not repeated. */
function latestUpdates(student: StudentRecord, older: ApprovedMessage[], alertDate: string | null): ParentUpdate[] {
  const updates: ParentUpdate[] = [
    ...older.flatMap((m): ParentUpdate[] =>
      m.approved_at ? [{ kind: "message", date: todayInPakistan(new Date(m.approved_at)), summary: m.summary, language: m.language }] : [],
    ),
    ...student.attendance.flatMap((a): ParentUpdate[] => (a.status === "present" || a.date === alertDate ? [] : [{ kind: a.status, date: a.date }])),
  ];
  return updates.sort((a, b) => b.date.localeCompare(a.date)).slice(0, UPDATES_SHOWN);
}

/** The notes for this child's weak topics come first. */
function notesFor(notes: StudyNote[], topics: Topic[]): ParentPage["notes"] {
  const weak = new Set(topics.filter((t) => t.percent < WEAK_BELOW).map(topicKey));
  return notes.map((note) => ({ ...note, isWeak: weak.has(topicKey(note)) })).sort((a, b) => Number(b.isWeak) - Number(a.isWeak));
}

export function toParentPage(
  student: StudentRecord,
  className: string,
  message: ApprovedMessage | null,
  alert: ApprovedMessage | null = null,
  links: Map<string, string> = new Map(),
  older: ApprovedMessage[] = [],
  shared: { notices: Notice[]; notes: StudyNote[]; fees: ParentFee[]; timetable: Timetable; events: CalendarEvent[] } = { notices: [], notes: [], fees: [], timetable: [], events: [] },
): ParentPage {
  const absence = alert && isCurrent(alert, student) ? alert : null;
  const voiceUrl = (m: ApprovedMessage) => (m.audio_url && links.get(m.audio_url)) || null;
  const { average, attendancePercent, topics, days, quizzes } = results(student);
  return {
    studentName: student.name,
    className,
    // The page uses the language of the message, so a parent never sees half Urdu and half English.
    language: message?.language ?? absence?.language ?? student.preferred_language,
    absence: absence && { id: absence.id, reply: absence.reply ?? null, summary: absence.summary, language: absence.language, voiceUrl: voiceUrl(absence), approvedAt: absence.approved_at ?? null },
    message: message && { id: message.id, reply: message.reply ?? null, summary: message.summary, tip: message.tip, voiceUrl: voiceUrl(message), approvedAt: message.approved_at ?? null },
    attendancePercent,
    average,
    topics,
    days,
    progress: weeklyMarks(quizzes),
    notices: shared.notices,
    timetable: shared.timetable,
    events: shared.events,
    fees: shared.fees,
    notes: notesFor(shared.notes, topics),
    updates: latestUpdates(student, older, absence?.absence_date ?? null),
  };
}

/** Null if the link is wrong, or the student no longer studies here. */
export async function readParentPage(token: string): Promise<ParentPage | null> {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  const db = createDb();

  const { data: student, error } = await db
    .from("students")
    .select(`${STUDENT_COLUMNS}, classes!inner(id, name, timetable)`)
    .eq("parent_token", token)
    .eq("status", "active")
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_SHOWN, { referencedTable: "attendance" })
    .maybeSingle()
    .overrideTypes<StudentRecord & { classes: { id: string; name: string; timetable: unknown } }, { merge: false }>();
  if (error) throw new Error(`Could not read the parent page: ${error.message}`);
  if (!student) return null;

  // Only what the teacher approved. "sent" means it was approved and then opened in WhatsApp.
  const newest = async (kind: MessageRow["kind"], count: number) => {
    const { data, error: messageError } = await db
      .from("messages")
      .select("id, reply, language, summary, tip, audio_url, absence_date, approved_at")
      .eq("student_id", student.id)
      .eq("kind", kind)
      .in("status", ["approved", "sent"])
      .order(kind === "absence" ? "absence_date" : "approved_at", { ascending: false })
      .limit(count)
      .overrideTypes<ApprovedMessage[], { merge: false }>();
    if (messageError) throw new Error(`Could not read the teacher's message: ${messageError.message}`);
    return data ?? [];
  };
  const [[message = null, ...older], [alert = null], notices, notes, fees, events] = await Promise.all([
    newest("progress", 1 + UPDATES_SHOWN),
    newest("absence", 1),
    readNotices(student.classes.id),
    readNotes(student.classes.id),
    readUnpaidFees(student.id),
    readParentEvents(todayInPakistan(), EVENTS_SHOWN),
  ]);

  const links = await storedVoices().links([message, alert].flatMap((m) => m?.audio_url ?? []));
  return toParentPage(student, student.classes.name, message, alert, links, older, { notices, notes, fees, timetable: toTimetable(student.classes.timetable), events });
}
