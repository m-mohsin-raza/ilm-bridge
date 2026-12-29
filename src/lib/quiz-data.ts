import "server-only";
import { percent } from "./calculate";
import type { CheckedQuiz, Quiz } from "./quiz";
import { readClassList } from "./scan-data";
import type { SchoolResult } from "./school";
import type { Subject } from "./subjects";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so only call it after requireTeacher(). subjects: the ones this teacher may mark.

type Row = { id: string; title: string | null; subject: string; topic: string; date: string; total_marks: number; marks: { student_id: string; obtained: number }[] };

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** The quizzes of one class in these subjects, newest first. */
export async function readQuizzes(classId: string, subjects: readonly Subject[]): Promise<Quiz[]> {
  const [students, found] = await Promise.all([
    readClassList(classId),
    createDb()
      .from("assessments")
      .select("id, title, subject, topic, date, total_marks, marks(student_id, obtained)")
      .eq("class_id", classId)
      .in("subject", [...subjects])
      .order("date", { ascending: false })
      .overrideTypes<Row[], { merge: false }>(),
  ]);
  check("read the quizzes", found.error);
  return found.data!.map((q) => {
    const marks = new Map(q.marks.map((m) => [m.student_id, Number(m.obtained)]));
    const total = Number(q.total_marks);
    return {
      id: q.id, title: q.title ?? "Quiz", subject: q.subject, topic: q.topic, date: q.date, total,
      marked: marks.size,
      average: percent([...marks.values()].reduce((sum, m) => sum + m, 0), marks.size * total),
      marks: students.map((s) => ({ ...s, obtained: marks.get(s.studentId) ?? null })),
    };
  });
}

/** One quiz, only if it is of this class and these subjects. */
export const readQuiz = async (classId: string, subjects: readonly Subject[], id: string) =>
  (await readQuizzes(classId, subjects)).find((q) => q.id === id) ?? null;

export const QUIZ_GONE = { ok: false, error: "This quiz was already deleted. Open the page again." } as const;

export async function updateQuiz(classId: string, old: Quiz, now: CheckedQuiz): Promise<SchoolResult> {
  const db = createDb();
  const twin = await db.from("assessments").select("id, topic").eq("class_id", classId).eq("subject", old.subject).eq("date", now.date).neq("id", old.id);
  check("read the quizzes", twin.error);
  // The same topic on the same day is one quiz everywhere else in the app.
  if (twin.data!.some((q) => q.topic.trim().toLowerCase() === now.topic.toLowerCase())) return { ok: false, error: `There is already a quiz on ${now.topic} on this day.` };

  // Marks of students who left the class are not in the form, but they must fit the new total too.
  const inClass = old.marks.map((m) => m.studentId);
  const higher = await db.from("marks").select("student_id").eq("assessment_id", old.id).gt("obtained", now.total);
  check("read the marks", higher.error);
  if (higher.data!.some((m) => !inClass.includes(m.student_id))) return { ok: false, error: "A student who left this class has a higher mark than this total." };

  const sent = inClass.filter((id) => id in now.marks);
  const filled = sent.filter((id) => now.marks[id] !== null);
  const empty = sent.filter((id) => now.marks[id] === null);
  const saved = await db.from("assessments").update({ topic: now.topic, date: now.date, total_marks: now.total }).eq("id", old.id);
  check("save the quiz", saved.error);
  if (filled.length > 0) {
    const { error } = await db.from("marks").upsert(filled.map((id) => ({ assessment_id: old.id, student_id: id, obtained: now.marks[id] })), { onConflict: "assessment_id,student_id" });
    check("save the marks", error);
  }
  if (empty.length > 0) {
    const { error } = await db.from("marks").delete().eq("assessment_id", old.id).in("student_id", empty);
    check("clear the empty marks", error);
  }
  return { ok: true };
}

/** Deletes the quiz with all its marks. */
export async function removeQuiz(classId: string, id: string): Promise<void> {
  const { error } = await createDb().from("assessments").delete().eq("id", id).eq("class_id", classId);
  check("delete the quiz", error);
}
