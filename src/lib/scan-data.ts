import "server-only";
import type { Teacher } from "./auth";
import type { CalendarEvent } from "./calendar";
import { readCalendar } from "./calendar-data";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { readApprovedLeave } from "./leave-data";
import { updateAbsenceAlerts } from "./message-data";
import { checkRows, closestPair, combineReadings, readingPrompt, readingSchema, shouldReadAgain, todayInPakistan, type ClassStudent, type Reading } from "./register";
import { createDb } from "./supabase/server";
import type { Attendance, ScanDetails, ScanForm, ScanRow } from "./types";

// Nothing here checks the login, so only call it after requireTeacher().

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

export async function readClassList(classId: string): Promise<ClassStudent[]> {
  const { data, error } = await createDb().from("students").select("id, roll_no, name").eq("class_id", classId).eq("status", "active").order("roll_no");
  check("read the class list", error);
  return (data ?? []).map((s) => ({ studentId: s.id, rollNo: s.roll_no, name: s.name }));
}

export function toScanForm(teacher: Teacher, students: ClassStudent[], quizzes: { subject: string; topic: string }[], events: CalendarEvent[] = [], onLeave: ScanForm["onLeave"] = []): ScanForm {
  const topics = new Map(quizzes.filter((q) => (teacher.subjects as readonly string[]).includes(q.subject)).map(({ subject, topic }) => [`${subject}|${topic}`.toLowerCase(), { subject, topic }]));
  return {
    today: todayInPakistan(),
    topics: [...topics.values()],
    subjects: teacher.subjects,
    canTakeAttendance: teacher.isClassTeacher,
    emptyRows: students.map((s) => ({ ...s, value: null, unclear: false })),
    onLeave,
    holidays: events.filter((e) => e.kind === "holiday"),
  };
}

const LEAVE_DAYS = 30; // attendance of older days is rarely typed
const daysAgo = (days: number) => todayInPakistan(new Date(Date.now() - days * 86_400_000));

export async function readScanForm(teacher: Teacher): Promise<ScanForm> {
  const [students, quizzes, events, onLeave] = await Promise.all([
    readClassList(teacher.classId),
    createDb().from("assessments").select("subject, topic").eq("class_id", teacher.classId).order("date", { ascending: false }),
    readCalendar(),
    teacher.isClassTeacher ? readApprovedLeave(teacher.classId, daysAgo(LEAVE_DAYS)) : [],
  ]);
  check("read the topics", quizzes.error);
  return toScanForm(teacher, students, quizzes.data ?? [], events, onLeave);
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

  const { quizId, isNew } = await openQuiz(classId, details);
  const saved = await db.from("marks").upsert(
    filled.map((r) => ({ assessment_id: quizId, student_id: r.studentId, obtained: r.value })),
    { onConflict: "assessment_id,student_id" },
  );
  if (saved.error && isNew) await db.from("assessments").delete().eq("id", quizId); // no quiz without marks
  check("save the marks", saved.error);

  if (!isNew) {
    const updated = await db.from("assessments").update({ total_marks: details.total }).eq("id", quizId);
    check("update the quiz", updated.error);
    if (empty.length > 0) {
      const removed = await db.from("marks").delete().eq("assessment_id", quizId).in("student_id", empty);
      check("clear the empty marks", removed.error);
    }
  }
  return filled.length;
}

/** Finds the quiz of this topic and day, or makes it. */
async function openQuiz(classId: string, details: Extract<ScanDetails, { kind: "marks" }>) {
  const db = createDb();
  const { subject, total, date } = details;
  const past = await db.from("assessments").select("id, topic, title, date, total_marks").eq("class_id", classId).eq("subject", subject);
  check("read the old quizzes", past.error);
  const old = past.data ?? [];
  // Keep the spelling the class already uses, so "fractions" joins "Fractions".
  const topic = old.find((q) => same(q.topic, details.topic))?.topic ?? details.topic.trim();
  const existing = old.find((q) => q.date === date && same(q.topic, topic));

  if (existing) return { quizId: existing.id as string, isNew: false, total: Number(existing.total_marks) };

  const lastNumber = Math.max(0, ...old.map((q) => Number(q.title?.match(/^Quiz (\d+)$/)?.[1] ?? 0)));
  const created = await db
    .from("assessments")
    .insert({ class_id: classId, subject, topic, title: `Quiz ${lastNumber + 1}`, total_marks: total, date })
    .select("id")
    .single();
  check("save the quiz", created.error);
  return { quizId: created.data!.id as string, isNew: true, total };
}

async function mustBeInClass(classId: string, studentId: string) {
  const isInClass = (await readClassList(classId)).some((s) => s.studentId === studentId);
  if (!isInClass) throw new Error("There is no such student in this class.");
}

/** Saves one student's marks and leaves the rest of the class as it is. Gives back what is wrong, or null. */
export async function saveStudentMark(
  classId: string,
  studentId: string,
  details: Extract<ScanDetails, { kind: "marks" }>,
  obtained: number,
): Promise<string | null> {
  const db = createDb();
  await mustBeInClass(classId, studentId);
  const { quizId, isNew, total } = await openQuiz(classId, details);
  // The total belongs to the whole class, so one student's form must not change it.
  if (total !== details.total) return `The class already has this quiz out of ${total}. Change "Out of" to ${total}.`;
  const { error } = await db
    .from("marks")
    .upsert([{ assessment_id: quizId, student_id: studentId, obtained }], { onConflict: "assessment_id,student_id" });
  if (error && isNew) await db.from("assessments").delete().eq("id", quizId); // no quiz without marks
  check("save the marks", error);
  return null;
}

/** Saves one student's attendance for one day, and the absence message if it is needed. */
export async function saveStudentDay(classId: string, studentId: string, date: string, status: Attendance): Promise<void> {
  await mustBeInClass(classId, studentId);
  const { error } = await createDb()
    .from("attendance")
    .upsert([{ student_id: studentId, date, status }], { onConflict: "student_id,date" });
  check("save the attendance", error);
  await updateAbsenceAlerts(classId, date, [{ studentId, value: status }]);
}
