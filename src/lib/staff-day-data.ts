import "server-only";
import { isAway, openLessons, weekday, type OpenLesson, type StaffStatus, type Substitute } from "./cover";
import { MAX_WAITING, type Leave, type LeaveError, type LeaveStatus } from "./leave";
import type { School, SchoolResult } from "./school";
import { createDb } from "./supabase/server";
import type { Subject } from "./subjects";
import { toTimetable } from "./timetable";

// Attendance and leave of the staff, and who takes the lessons of somebody who is away.
// Nothing here checks the login, so call requireAdmin() or requireTeacher() first.

export type StaffLeave = Leave & { staffId: string; staffName: string };
export type StaffDay = { statuses: Record<string, StaffStatus>; saved: boolean; lessons: OpenLesson[]; requests: StaffLeave[] };
/** A lesson that a teacher takes for somebody else. */
export type Cover = { date: string; className: string; start: string; subject: Subject; absentName: string };

const LEAVE = "id, staff_id, starts_on, ends_on, reason, status, answer, staff!inner(name)";
type LeaveRow = { id: string; staff_id: string; starts_on: string; ends_on: string; reason: string; status: LeaveStatus; answer: string | null; staff: { name: string } };
const SHOWN = 20;
const DUPLICATE = "23505";

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const toLeave = (r: LeaveRow): StaffLeave => ({ id: r.id, from: r.starts_on, to: r.ends_on, reason: r.reason, status: r.status, answer: r.answer, staffId: r.staff_id, staffName: r.staff.name });

async function readLessons(date: string, statuses: Record<string, StaffStatus>, { classes, teachers }: School): Promise<OpenLesson[]> {
  const { data, error } = await createDb().from("substitutes").select("class_id, starts_at, subject, absent_id, teacher_id").eq("date", date);
  check("read the substitutes", error);
  const substitutes: Substitute[] = data!.map((s) => ({ classId: s.class_id, start: s.starts_at, subject: s.subject, absentId: s.absent_id, teacherId: s.teacher_id }));
  const away = teachers.filter((t) => isAway(statuses[t.id] ?? null)).map((t) => t.id);
  const canTeach = teachers.filter((t) => t.active && t.position !== "principal" && t.position !== "vice_principal").map((t) => t.id);
  return openLessons(date, away, canTeach, classes, substitutes);
}

/** What is saved for the day. Somebody with approved leave is on leave until the school says otherwise. */
async function readStatuses(date: string): Promise<{ statuses: Record<string, StaffStatus>; saved: boolean }> {
  const db = createDb();
  const [marked, leave] = await Promise.all([
    db.from("staff_attendance").select("staff_id, status").eq("date", date),
    db.from("staff_leave").select("staff_id").eq("status", "approved").lte("starts_on", date).gte("ends_on", date),
  ]);
  check("read the staff attendance", marked.error ?? leave.error);
  return {
    statuses: Object.fromEntries([...leave.data!.map((l) => [l.staff_id, "leave"]), ...marked.data!.map((m) => [m.staff_id, m.status])]),
    saved: marked.data!.length > 0,
  };
}

export async function readStaffDay(date: string, school: School): Promise<StaffDay> {
  const [day, requests] = await Promise.all([
    readStatuses(date),
    createDb().from("staff_leave").select(LEAVE).order("created_at", { ascending: false }).limit(SHOWN).overrideTypes<LeaveRow[], { merge: false }>(),
  ]);
  check("read the leave requests", requests.error);
  return { ...day, lessons: await readLessons(date, day.statuses, school), requests: requests.data!.map(toLeave) };
}

export async function saveStaffDay(date: string, statuses: Record<string, StaffStatus>): Promise<void> {
  const db = createDb();
  const { error } = await db.from("staff_attendance").upsert(Object.entries(statuses).map(([staff_id, status]) => ({ staff_id, date, status })), { onConflict: "staff_id,date" });
  check("save the staff attendance", error);
  // Somebody who came after all takes their own lessons.
  const here = Object.entries(statuses).filter(([, status]) => !isAway(status)).map(([id]) => id);
  if (here.length > 0) check("clear the substitutes", (await db.from("substitutes").delete().eq("date", date).in("absent_id", here)).error);
  const away = Object.entries(statuses).filter(([, status]) => isAway(status)).map(([id]) => id);
  if (away.length > 0) check("clear the substitutes", (await db.from("substitutes").delete().eq("date", date).in("teacher_id", away)).error);
}

/** teacherId null takes the substitute off. */
export async function saveSubstitute(date: string, lesson: { classId: string; start: string; absentId: string }, teacherId: string | null, school: School): Promise<SchoolResult> {
  const db = createDb();
  const open = (await readLessons(date, (await readStatuses(date)).statuses, school)).find((l) => l.classId === lesson.classId && l.start === lesson.start && l.absentId === lesson.absentId);
  if (!open) return { ok: false, error: "This lesson no longer needs a substitute. Open the page again." };
  if (teacherId && !open.free.includes(teacherId)) return { ok: false, error: "This teacher is not free at that time. Choose somebody else." };
  const removed = await db.from("substitutes").delete().eq("date", date).eq("class_id", open.classId).eq("starts_at", open.start);
  check("change the substitute", removed.error);
  if (!teacherId) return { ok: true };
  const { error } = await db.from("substitutes").insert({ date, class_id: open.classId, starts_at: open.start, subject: open.subject, absent_id: open.absentId, teacher_id: teacherId });
  if (error?.code === DUPLICATE) return { ok: false, error: "This teacher is not free at that time. Choose somebody else." };
  check("save the substitute", error);
  return { ok: true };
}

/** Only one answer counts. */
export async function answerStaffLeave(id: string, approve: boolean, answer: string | null): Promise<{ staffId: string } | null> {
  const { data, error } = await createDb().from("staff_leave").update({ status: approve ? "approved" : "declined", answer, answered_at: new Date().toISOString() })
    .eq("id", id).eq("status", "pending").select("staff_id");
  check("save the answer", error);
  return data!.length > 0 ? { staffId: data![0].staff_id } : null;
}

export async function countStaffLeave(): Promise<number> {
  const { count, error } = await createDb().from("staff_leave").select("id", { count: "exact", head: true }).eq("status", "pending");
  check("count the leave requests", error);
  return count ?? 0;
}

/** The teacher's own requests, newest first. */
export async function readOwnLeave(staffId: string): Promise<Leave[]> {
  const { data, error } = await createDb().from("staff_leave").select(LEAVE).eq("staff_id", staffId).order("starts_on", { ascending: false }).limit(SHOWN).overrideTypes<LeaveRow[], { merge: false }>();
  check("read the leave requests", error);
  return data!.map(toLeave);
}

/** Null when it is saved, or what is wrong. */
export async function insertStaffLeave(staffId: string, leave: { from: string; to: string; reason: string }): Promise<LeaveError | null> {
  const db = createDb();
  const open = await db.from("staff_leave").select("starts_on, ends_on, status").eq("staff_id", staffId).neq("status", "declined").gte("ends_on", leave.from);
  check("read the earlier requests", open.error);
  if (open.data!.some((l) => l.starts_on <= leave.to && l.ends_on >= leave.from)) return "overlap";
  if (open.data!.filter((l) => l.status === "pending").length >= MAX_WAITING) return "waiting";
  const { error } = await db.from("staff_leave").insert({ staff_id: staffId, starts_on: leave.from, ends_on: leave.to, reason: leave.reason });
  check("send the leave request", error);
  return null;
}

/** A teacher takes back their own request while it waits. */
export async function withdrawStaffLeave(staffId: string, id: string): Promise<void> {
  const { error } = await createDb().from("staff_leave").delete().eq("id", id).eq("staff_id", staffId).eq("status", "pending");
  check("take back the request", error);
}

/** Lessons this teacher takes for others, from today on. */
export async function readCovers(teacherId: string, today: string): Promise<Cover[]> {
  const { data, error } = await createDb().from("substitutes").select("date, starts_at, subject, absent_id, classes!inner(name, timetable)").eq("teacher_id", teacherId).gte("date", today).order("date").order("starts_at")
    .overrideTypes<{ date: string; starts_at: string; subject: Subject; absent_id: string; classes: { name: string; timetable: unknown } }[], { merge: false }>();
  check("read the substitute lessons", error);
  // A lesson that the school has moved in the timetable since then is left out.
  const current = data!.filter((s) => toTimetable(s.classes.timetable).some((p) => p.start === s.starts_at && p.subjects[weekday(s.date)] === s.subject));
  if (current.length === 0) return [];
  const names = await createDb().from("staff").select("user_id, name").in("user_id", [...new Set(current.map((s) => s.absent_id))]);
  check("read the names", names.error);
  return current.map((s) => ({ date: s.date, className: s.classes.name, start: s.starts_at, subject: s.subject, absentName: names.data!.find((n) => n.user_id === s.absent_id)?.name ?? "a teacher" }));
}
