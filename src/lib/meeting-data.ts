import "server-only";
import { isOver, timeInPakistan, type ParentMeetings, type Slot, type TeacherSlot } from "./meetings";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";

// Nothing here checks who asks, so call requireClassTeacher() or knownStudent() first.

const DUPLICATE = "23505";
type Row = { id: string; date: string; starts_at: string; ends_at: string; student_id: string | null };

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}
const toSlot = (r: Row): Slot => ({ id: r.id, date: r.date, start: r.starts_at, end: r.ends_at });

async function readSlots(classId: string): Promise<Row[]> {
  const { data, error } = await createDb().from("meeting_slots").select("id, date, starts_at, ends_at, student_id").eq("class_id", classId).gte("date", todayInPakistan()).order("date").order("starts_at")
    .overrideTypes<Row[], { merge: false }>();
  check("read the meeting times", error);
  return data!;
}

export async function readTeacherSlots(classId: string): Promise<TeacherSlot[]> {
  const rows = await readSlots(classId);
  const ids = rows.flatMap((r) => r.student_id ?? []);
  const names = ids.length === 0 ? null : await createDb().from("students").select("id, name, parent_name").in("id", ids);
  check("read the names", names?.error ?? null);
  return rows.map((r) => {
    const s = names?.data?.find((n) => n.id === r.student_id);
    return { ...toSlot(r), student: r.student_id ? (s ? `${s.name}${s.parent_name ? `, parent ${s.parent_name}` : ""}` : "A student who left") : null };
  });
}

/** Times that exist already stay as they are. */
export async function insertSlots(classId: string, slots: Omit<Slot, "id">[]): Promise<"saved" | "clash"> {
  const old = (await readSlots(classId)).filter((r) => r.date === slots[0].date);
  if (old.some((o) => slots.some((s) => o.starts_at < s.end && s.start < o.ends_at))) return "clash";
  const { error } = await createDb().from("meeting_slots").insert(slots.map((s) => ({ class_id: classId, date: s.date, starts_at: s.start, ends_at: s.end })));
  if (error?.code === DUPLICATE) return "clash";
  check("save the meeting times", error);
  return "saved";
}

export async function removeSlot(classId: string, id: string): Promise<void> {
  check("remove the time", (await createDb().from("meeting_slots").delete().eq("id", id).eq("class_id", classId)).error);
}
/** Only the times that nobody chose. */
export async function removeFreeSlots(classId: string, date: string): Promise<void> {
  check("remove the times", (await createDb().from("meeting_slots").delete().eq("class_id", classId).eq("date", date).is("student_id", null)).error);
}

export async function readParentMeetings(classId: string, studentId: string): Promise<ParentMeetings> {
  const [today, now] = [todayInPakistan(), timeInPakistan()];
  const rows = (await readSlots(classId)).filter((r) => !isOver({ date: r.date, start: r.starts_at }, today, now));
  return { mine: rows.filter((r) => r.student_id === studentId).map(toSlot), free: rows.filter((r) => r.student_id === null).map(toSlot) };
}

/** The first parent who asks gets it. taken: somebody was faster, or it is over. already: this child has a time on that day. */
export async function bookSlot(studentId: string, id: string): Promise<"booked" | "taken" | "already"> {
  const db = createDb();
  const student = await db.from("students").select("class_id").eq("id", studentId).single();
  check("read the student", student.error);
  const slot = (await readParentMeetings(student.data!.class_id, studentId)).free.find((s) => s.id === id);
  if (!slot) return "taken";
  const { data, error } = await db.from("meeting_slots").update({ student_id: studentId }).eq("id", id).is("student_id", null).select("id");
  if (error?.code === DUPLICATE) return "already";
  check("book the time", error);
  return data!.length > 0 ? "booked" : "taken";
}
export async function cancelSlot(studentId: string, id: string): Promise<void> {
  check("cancel the time", (await createDb().from("meeting_slots").update({ student_id: null }).eq("id", id).eq("student_id", studentId)).error);
}
