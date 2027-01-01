import "server-only";
import { classResults, studentResults, subjectMarks } from "./calculate";
import { createDb } from "./supabase/server";
import type { Teacher } from "./auth";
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
  year_started_on?: string | null; // marks and attendance before this day belong to an earlier class
  attendance: { date: string; status: Attendance }[];
  marks: {
    obtained: number;
    assessments: { subject: string; topic: string; title: string | null; total_marks: number; date: string };
  }[];
};

// More than the 25 days on screen, because an older message shows the 25 days before it was written.
export const DAYS_READ = 75;

export const STUDENT_COLUMNS =
  "id, roll_no, name, parent_name, parent_phone, parent_token, preferred_language, year_started_on, attendance(date, status), marks(obtained, assessments!inner(subject, topic, title, total_marks, date))";

/** Students who study in one class now, with their marks and latest attendance, in one request. */
export async function readStudents(classId: string, studentId?: string): Promise<StudentRecord[]> {
  let query = createDb()
    .from("students")
    .select(STUDENT_COLUMNS)
    .eq("class_id", classId)
    .eq("status", "active")
    .order("roll_no")
    // These two apply to each student separately, not to the whole class.
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_READ, { referencedTable: "attendance" });
  if (studentId) query = query.eq("id", studentId);

  const { data, error } = await query.overrideTypes<StudentRecord[], { merge: false }>();
  if (error) throw new Error(`Could not read the students: ${error.message}`);
  return data.map(thisYear);
}

/** A subject teacher sees only the marks of their own subjects. The class teacher sees all of them. */
export function visibleRecords(records: StudentRecord[], teacher: Pick<Teacher, "isClassTeacher" | "subjects">): StudentRecord[] {
  if (teacher.isClassTeacher) return records;
  const own: readonly string[] = teacher.subjects;
  return records.map((record) => ({ ...record, marks: record.marks.filter((m) => own.includes(m.assessments.subject)) }));
}

/** Without the marks and attendance of an earlier class. */
export function thisYear<T extends Pick<StudentRecord, "year_started_on" | "attendance" | "marks">>(record: T): T {
  const from = record.year_started_on;
  if (!from) return record;
  return { ...record, attendance: record.attendance.filter((a) => a.date >= from), marks: record.marks.filter((m) => m.assessments.date >= from) };
}

export function results(all: StudentRecord) {
  const record = thisYear(all);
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
    .select("student_id, kind, status, reply, created_at, students!inner(class_id)")
    .eq("students.class_id", classId)
    .eq("students.status", "active")
    .or(`status.eq.draft,reply.eq.talk,and(kind.eq.progress,created_at.gte.${since})`);
  if (error) throw new Error(`Could not read the messages: ${error.message}`);

  const drafts = data.filter((m) => m.status === "draft");
  return {
    messagesToReview: drafts.length,
    parentsToTalk: new Set(data.filter((m) => m.reply === "talk" && (m.status === "approved" || m.status === "sent")).map((m) => m.student_id)).size,
    absentToReview: drafts.filter((m) => m.kind === "absence").length,
    recentlyWritten: new Set(data.filter((m) => m.kind === "progress" && (m.status === "draft" || m.created_at >= since)).map((m) => m.student_id as string)),
  };
}

const NO_MESSAGES = { messagesToReview: 0, parentsToTalk: 0, absentToReview: 0, recentlyWritten: new Set<string>() };

async function readLastCheck(classId: string): Promise<string | null> {
  const { data, error } = await createDb().from("classes").select("checked_at").eq("id", classId).single();
  if (error) throw new Error(`Could not read the last check: ${error.message}`);
  return data.checked_at ?? null;
}

export async function readClassPage(teacher: Teacher): Promise<ClassPage> {
  const [records, { recentlyWritten, ...counts }, last] = await Promise.all([
    readStudents(teacher.classId),
    teacher.isClassTeacher ? readMessageCounts(teacher.classId) : NO_MESSAGES,
    teacher.isClassTeacher ? readLastCheck(teacher.classId) : null,
  ]);
  const visible = visibleRecords(records, teacher);
  const part = toClassPart(visible);
  return {
    className: teacher.className,
    teacherName: teacher.name,
    ...part,
    ...counts,
    subjects: subjectMarks(visible.flatMap((r) => results(r).quizzes)),
    // The timer rings only on the live site.
    weeklyCheck: { last, isAutomatic: process.env.VERCEL_ENV === "production" && Boolean(process.env.CRON_SECRET) },
    toWrite: !teacher.isClassTeacher ? [] : part.students
      // Without marks there is nothing for the AI to explain yet.
      .filter((s) => s.status !== "on_track" && s.average !== null && !recentlyWritten.has(s.id))
      .map((s) => s.id),
  };
}

/** Null if there is no such student in this class, so a teacher can never open another class's student. */
export async function readStudentPage(teacher: Teacher, studentId: string): Promise<StudentPage | null> {
  const [record] = visibleRecords(await readStudents(teacher.classId, studentId), teacher);
  return record ? toStudentPage(record) : null;
}
