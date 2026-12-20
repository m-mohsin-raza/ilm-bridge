import "server-only";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { updateAbsenceAlerts } from "./message-data";
import { checkRows, closestPair, combineReadings, readingPrompt, readingSchema, shouldReadAgain, todayInPakistan, type ClassStudent, type Reading } from "./register";
import { createDb } from "./supabase/server";
import type { ScanDetails, ScanForm, ScanRow } from "./types";

// Nothing here checks the login, so only call it after requireTeacher().

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

export async function readClassList(classId: string): Promise<ClassStudent[]> {
  const { data, error } = await createDb().from("students").select("id, roll_no, name").eq("class_id", classId).order("roll_no");
  check("read the class list", error);
  return (data ?? []).map((s) => ({ studentId: s.id, rollNo: s.roll_no, name: s.name }));
}

export function toScanForm(students: ClassStudent[], quizzes: { subject: string; topic: string }[]): ScanForm {
  const topics = new Map(quizzes.map(({ subject, topic }) => [`${subject}|${topic}`.toLowerCase(), { subject, topic }]));
  return {
    today: todayInPakistan(),
    topics: [...topics.values()],
    emptyRows: students.map((s) => ({ ...s, value: null, unclear: false })),
  };
}

export async function readScanForm(classId: string): Promise<ScanForm> {
  const [students, quizzes] = await Promise.all([
    readClassList(classId),
    createDb().from("assessments").select("subject, topic").eq("class_id", classId).order("date", { ascending: false }),
  ]);
  check("read the topics", quizzes.error);
  return toScanForm(students, quizzes.data ?? []);
}

/** Null if the photo could not be read. Throws if Gemini did not answer. */
export async function readRegister(
  details: ScanDetails,
  photo: { type: string; bytes: Uint8Array },
  students: ClassStudent[],
): Promise<ScanRow[] | null> {
  const contents = [
    { inlineData: { mimeType: photo.type, data: Buffer.from(photo.bytes).toString("base64") } },
    { text: readingPrompt(details, students) },
  ];
  // Two separate readings at the same time. Each has its own backup, so they never share a model.
  const results = await Promise.allSettled(
    FAST_MODELS.map((model, i) => askGemini(readingSchema, contents, [model, model, BACKUP_MODELS[i]])),
  );
  const readings = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (readings.length === 0) throw new Error("Gemini did not answer.");
  if (readings.length < 2 || !shouldReadAgain(details, students, readings[0], readings[1])) {
    return combineReadings(details, students, readings);
  }

  const again = await Promise.allSettled(FAST_MODELS.map((model) => askGemini(readingSchema, contents, [model])));
  const [byFirst, bySecond] = readings.map((reading, i): Reading[] => {
    const second = again[i];
    return second.status === "fulfilled" ? [reading, second.value] : [reading];
  });
  return combineReadings(details, students, closestPair(details, students, byFirst, bySecond));
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Saves what the teacher checked. Saving the same day or the same quiz again corrects it, it never makes a copy. */
export async function saveRegister(classId: string, details: ScanDetails, rows: unknown): Promise<number> {
  const db = createDb();
  const { filled, empty } = checkRows(details, rows, await readClassList(classId));

  if (details.kind === "attendance") {
    const { error } = await db.from("attendance").upsert(
      filled.map((r) => ({ student_id: r.studentId, date: details.date, status: r.value })),
      { onConflict: "student_id,date" },
    );
    check("save the attendance", error);
    await updateAbsenceAlerts(classId, details.date, filled);
    return filled.length;
  }

  const { subject, total, date } = details;
  const past = await db.from("assessments").select("id, topic, title, date").eq("class_id", classId).eq("subject", subject);
  check("read the old quizzes", past.error);
  const old = past.data ?? [];
  // Keep the spelling the class already uses, so "fractions" joins "Fractions".
  const topic = old.find((q) => same(q.topic, details.topic))?.topic ?? details.topic.trim();
  const existing = old.find((q) => q.date === date && same(q.topic, topic));

  let quizId = existing?.id as string | undefined;
  if (!quizId) {
    const lastNumber = Math.max(0, ...old.map((q) => Number(q.title?.match(/^Quiz (\d+)$/)?.[1] ?? 0)));
    const created = await db
      .from("assessments")
      .insert({ class_id: classId, subject, topic, title: `Quiz ${lastNumber + 1}`, total_marks: total, date })
      .select("id")
      .single();
    check("save the quiz", created.error);
    quizId = created.data!.id as string;
  }

  const saved = await db.from("marks").upsert(
    filled.map((r) => ({ assessment_id: quizId, student_id: r.studentId, obtained: r.value })),
    { onConflict: "assessment_id,student_id" },
  );
  if (saved.error && !existing) await db.from("assessments").delete().eq("id", quizId); // no quiz without marks
  check("save the marks", saved.error);

  if (existing) {
    const updated = await db.from("assessments").update({ total_marks: total }).eq("id", quizId);
    check("update the quiz", updated.error);
    if (empty.length > 0) {
      const removed = await db.from("marks").delete().eq("assessment_id", quizId).in("student_id", empty);
      check("clear the empty marks", removed.error);
    }
  }
  return filled.length;
}
