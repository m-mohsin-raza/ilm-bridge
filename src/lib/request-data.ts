import "server-only";
import { showPhone } from "./messages";
import { todayInPakistan } from "./register";
import type { SchoolResult } from "./school";
import type { CheckedRequest, Reason, RequestStatus, StudentRequest } from "./student-request";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so call requireTeacher() or requireAdmin() first.

const COLUMNS = "id, class_id, teacher_name, reason, student_name, parent_name, parent_phone, roll_no, admission_no, gender, date_of_birth, note, status, answer, created_at, classes!inner(name)";
type Row = {
  id: string; class_id: string; teacher_name: string; reason: Reason; student_name: string; parent_name: string | null; parent_phone: string | null;
  roll_no: number | null; admission_no: string | null; gender: string | null; date_of_birth: string | null; note: string | null;
  status: RequestStatus; answer: string | null; created_at: string; classes: { name: string };
};
const ANSWERED_SHOWN = 30;
const MOST_WAITING = 30; // for one teacher
export const ALREADY_ANSWERED = { ok: false, error: "This request was already answered. Open the page again." } as const;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const toRequest = (r: Row): StudentRequest => ({
  id: r.id, classId: r.class_id, className: r.classes.name, teacherName: r.teacher_name, reason: r.reason,
  name: r.student_name, parentName: r.parent_name ?? "", parentPhone: showPhone(r.parent_phone), rollNo: r.roll_no?.toString() ?? "",
  admissionNo: r.admission_no ?? "", gender: r.gender ?? "", dateOfBirth: r.date_of_birth ?? "", note: r.note ?? "",
  status: r.status, answer: r.answer ?? "", date: todayInPakistan(new Date(r.created_at)),
});

export async function insertRequest(teacher: { id: string; name: string }, r: CheckedRequest): Promise<SchoolResult> {
  const db = createDb();
  const waiting = await db.from("student_requests").select("id", { count: "exact", head: true }).eq("teacher_id", teacher.id).eq("status", "pending");
  check("count the requests", waiting.error);
  if ((waiting.count ?? 0) >= MOST_WAITING) return { ok: false, error: "You have many requests waiting. Let the school answer those first." };
  const { error } = await db.from("student_requests").insert({
    class_id: r.classId, teacher_id: teacher.id, teacher_name: teacher.name, reason: r.reason, student_name: r.name,
    parent_name: r.parentName, parent_phone: r.parentPhone, roll_no: r.rollNo, admission_no: r.admissionNo, gender: r.gender, date_of_birth: r.dateOfBirth, note: r.note,
  });
  check("send the request", error);
  return { ok: true };
}

/** A teacher takes back their own request while it waits. */
export async function withdrawRequest(teacherId: string, id: string): Promise<void> {
  const { error } = await createDb().from("student_requests").delete().eq("id", id).eq("teacher_id", teacherId).eq("status", "pending");
  check("take back the request", error);
}

async function read(status: "pending" | "answered" | "all", limit: number, teacherId?: string): Promise<StudentRequest[]> {
  let query = createDb().from("student_requests").select(COLUMNS);
  if (teacherId) query = query.eq("teacher_id", teacherId);
  if (status === "pending") query = query.eq("status", "pending");
  if (status === "answered") query = query.neq("status", "pending");
  const { data, error } = await query.order("created_at", { ascending: false }).limit(limit).overrideTypes<Row[], { merge: false }>();
  check("read the requests", error);
  return data!.map(toRequest);
}

/** The newest requests of one teacher, for every class they teach. */
export const readOwnRequests = (teacherId: string) => read("all", ANSWERED_SHOWN, teacherId);

/** Everything that waits, and the last answers. */
export async function readRequests(): Promise<{ waiting: StudentRequest[]; answered: StudentRequest[] }> {
  const [waiting, answered] = await Promise.all([read("pending", 500), read("answered", ANSWERED_SHOWN)]);
  return { waiting, answered };
}

export async function readRequest(id: string): Promise<StudentRequest | null> {
  const { data, error } = await createDb().from("student_requests").select(COLUMNS).eq("id", id).maybeSingle().overrideTypes<Row, { merge: false }>();
  check("read the request", error);
  return data && toRequest(data);
}

export async function countRequests(): Promise<number> {
  const { count, error } = await createDb().from("student_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  check("count the requests", error);
  return count ?? 0;
}

/** Only one answer counts, also if two people of the school answer at the same time. */
export async function answerRequest(id: string, status: Exclude<RequestStatus, "pending">, answer: string | null): Promise<SchoolResult> {
  const { data, error } = await createDb()
    .from("student_requests")
    .update({ status, answer, answered_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  check("save the answer", error);
  return data!.length > 0 ? { ok: true } : ALREADY_ANSWERED;
}
