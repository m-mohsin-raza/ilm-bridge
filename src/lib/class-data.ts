import "server-only";
import { classResults, studentResults } from "./calculate";
import { createDb } from "./supabase/server";
import type { Attendance, ClassPage, Lang, StudentPage } from "./types";

// Reads the database. Nothing here checks the login, so only call it after requireTeacher().

export type StudentRecord = {
  id: string;
  roll_no: number;
  name: string;
  parent_name: string | null;
  parent_phone: string | null;
  parent_token: string;
  preferred_language: Lang;
  attendance: { date: string; status: Attendance }[];
  marks: {
    obtained: number;
    assessments: { subject: string; topic: string; title: string | null; total_marks: number; date: string };
  }[];
};

// More than the 25 days on screen, because an older message shows the 25 days before it was written.
export const DAYS_READ = 75;

export const STUDENT_COLUMNS =
  "id, roll_no, name, parent_name, parent_phone, parent_token, preferred_language, attendance(date, status), marks(obtained, assessments!inner(subject, topic, title, total_marks, date))";

/** Students of one class with their marks and latest attendance, in one request. */
export async function readStudents(classId: string, studentId?: string): Promise<StudentRecord[]> {
  let query = createDb()
    .from("students")
    .select(STUDENT_COLUMNS)
    .eq("class_id", classId)
    .order("roll_no")
    // These two apply to each student separately, not to the whole class.
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_READ, { referencedTable: "attendance" });
  if (studentId) query = query.eq("id", studentId);

  const { data, error } = await query.overrideTypes<StudentRecord[], { merge: false }>();
  if (error) throw new Error(`Could not read the students: ${error.message}`);
  return data;
}

export function results(record: StudentRecord) {
  return studentResults({
    days: record.attendance,
    quizzes: record.marks.map(({ obtained, assessments: quiz }) => ({
      title: quiz.title ?? "Quiz",
      subject: quiz.subject,
      topic: quiz.topic,
      obtained: Number(obtained),
      total: Number(quiz.total_marks),
      date: quiz.date,
    })),
  });
}

export function toClassPart(records: StudentRecord[]) {
  return classResults(
    records.map((record) => {
      const { days, average, weakTopics, status } = results(record);
      return { id: record.id, rollNo: record.roll_no, name: record.name, days, average, weakTopics, status };
    }),
  );
}

export function toStudentPage(record: StudentRecord): StudentPage {
  const { average, topics, days, quizzes } = results(record);
  return {
    id: record.id,
    rollNo: record.roll_no,
    name: record.name,
    parentName: record.parent_name ?? "",
    language: record.preferred_language,
    average,
    topics,
    days,
    quizzes,
  };
}

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

async function readMessageCounts(classId: string) {
  const since = new Date(Date.now() - WEEK_MS).toISOString();
  const { data, error } = await createDb()
    .from("messages")
    .select("student_id, kind, status, students!inner(class_id)")
    .eq("students.class_id", classId)
    .or(`status.eq.draft,and(kind.eq.progress,created_at.gte.${since})`);
  if (error) throw new Error(`Could not read the messages: ${error.message}`);

  const drafts = data.filter((m) => m.status === "draft");
  return {
    messagesToReview: drafts.length,
    absentToReview: drafts.filter((m) => m.kind === "absence").length,
    recentlyWritten: new Set(data.filter((m) => m.kind === "progress").map((m) => m.student_id as string)),
  };
}

export async function readClassPage(teacher: { classId: string; className: string; name: string }): Promise<ClassPage> {
  const [records, { recentlyWritten, ...counts }] = await Promise.all([
    readStudents(teacher.classId),
    readMessageCounts(teacher.classId),
  ]);
  const part = toClassPart(records);
  return {
    className: teacher.className,
    teacherName: teacher.name,
    ...part,
    ...counts,
    toWrite: part.students
      // Without marks there is nothing for the AI to explain yet.
      .filter((s) => s.status !== "on_track" && s.average !== null && !recentlyWritten.has(s.id))
      .map((s) => s.id),
  };
}

/** Null if there is no such student in this class, so a teacher can never open another class's student. */
export async function readStudentPage(classId: string, studentId: string): Promise<StudentPage | null> {
  const [record] = await readStudents(classId, studentId);
  return record ? toStudentPage(record) : null;
}
