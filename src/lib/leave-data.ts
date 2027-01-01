import "server-only";
import { leaveDays, MAX_WAITING, type Leave, type LeaveError, type LeaveStatus } from "./leave";
import { saveStudentDay } from "./scan-data";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";

// Leave that parents ask for. Teacher functions need requireClassTeacher() first, parent functions knownStudent().

type Row = { id: string; student_id: string; starts_on: string; ends_on: string; reason: string; status: LeaveStatus; answer: string | null; students: { name: string; roll_no: number } };
export type ClassLeave = Leave & { studentId: string; studentName: string; rollNo: number };
const COLUMNS = "id, student_id, starts_on, ends_on, reason, status, answer, students!inner(name, roll_no, class_id, status)";
const SHOWN = 40;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const toLeave = (r: Omit<Row, "students" | "student_id">): Leave => ({ id: r.id, from: r.starts_on, to: r.ends_on, reason: r.reason, status: r.status, answer: r.answer });

/** Waiting requests come first, then the newest. */
export async function readClassLeave(classId: string): Promise<ClassLeave[]> {
  const { data, error } = await createDb().from("leave_requests").select(COLUMNS).eq("students.class_id", classId).eq("students.status", "active")
    .order("starts_on", { ascending: false }).limit(SHOWN).overrideTypes<Row[], { merge: false }>();
  check("read the leave requests", error);
  const all = data!.map((r) => ({ ...toLeave(r), studentId: r.student_id, studentName: r.students.name, rollNo: r.students.roll_no }));
  return [...all.filter((l) => l.status === "pending"), ...all.filter((l) => l.status !== "pending")];
}

/** The last requests of one child. */
export async function readStudentLeave(studentId: string): Promise<Leave[]> {
  const { data, error } = await createDb().from("leave_requests").select("id, starts_on, ends_on, reason, status, answer").eq("student_id", studentId).order("starts_on", { ascending: false }).limit(5);
  check("read the leave requests", error);
  return data!.map((r) => toLeave(r as Omit<Row, "students" | "student_id">));
}

/** Null when it is saved, or what is wrong. */
export async function insertLeave(studentId: string, leave: { from: string; to: string; reason: string }): Promise<LeaveError | null> {
  const db = createDb();
  const open = await db.from("leave_requests").select("starts_on, ends_on, status").eq("student_id", studentId).neq("status", "declined").gte("ends_on", leave.from);
  check("read the earlier requests", open.error);
  if (open.data!.some((l) => l.starts_on <= leave.to && l.ends_on >= leave.from)) return "overlap";
  if (open.data!.filter((l) => l.status === "pending").length >= MAX_WAITING) return "waiting";
  const { error } = await db.from("leave_requests").insert({ student_id: studentId, starts_on: leave.from, ends_on: leave.to, reason: leave.reason });
  check("send the leave request", error);
  return null;
}

/**
 * Answers a request of this class once. Null if somebody already answered it.
 * Days that were already saved as absent become leave. Later days are filled in when the teacher takes attendance.
 */
export async function answerLeave(classId: string, id: string, approve: boolean, answer: string | null, teacherName: string): Promise<{ studentId: string } | null> {
  const db = createDb();
  const found = await db.from("leave_requests").select("student_id, starts_on, ends_on, students!inner(class_id)").eq("id", id).eq("students.class_id", classId).maybeSingle();
  check("read the leave request", found.error);
  if (!found.data) return null;
  const { student_id, starts_on, ends_on } = found.data as unknown as Row;
  const { data, error } = await db.from("leave_requests")
    .update({ status: approve ? "approved" : "declined", answer, answered_by: teacherName, answered_at: new Date().toISOString() })
    .eq("id", id).eq("status", "pending").select("id");
  check("save the answer", error);
  if (data!.length === 0) return null;
  if (approve) {
    const days = leaveDays(starts_on, ends_on).filter((day) => day <= todayInPakistan());
    const absent = days.length > 0 ? await db.from("attendance").select("date").eq("student_id", student_id).eq("status", "absent").in("date", days) : null;
    check("read the attendance", absent?.error ?? null);
    for (const { date } of absent?.data ?? []) await saveStudentDay(classId, student_id, date as string, "leave");
  }
  return { studentId: student_id };
}

/** Approved leave that is not over, to fill in when the teacher takes attendance. */
export async function readApprovedLeave(classId: string, since: string): Promise<{ studentId: string; from: string; to: string }[]> {
  const { data, error } = await createDb().from("leave_requests").select("student_id, starts_on, ends_on, students!inner(class_id)").eq("students.class_id", classId).eq("status", "approved").gte("ends_on", since);
  check("read the approved leave", error);
  return data!.map((l) => ({ studentId: l.student_id as string, from: l.starts_on as string, to: l.ends_on as string }));
}
