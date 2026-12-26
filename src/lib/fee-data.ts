import "server-only";
import { feeReminder, type Fee, type NewFee, type ParentFee } from "./fees";
import { whatsappLink } from "./messages";
import { alertAboutFees } from "./phone-alerts";
import { todayInPakistan } from "./register";
import type { SchoolResult } from "./school";
import type { StudentStatus } from "./student-profile";
import { createDb } from "./supabase/server";
import type { Lang } from "./types";

// Nothing here checks the login, so only call it after requireAdmin(). readUnpaidFees() is for the parent page.

const PAGE = 1000; // Supabase gives back at most this many rows at a time
const AT_ONCE = 200; // ids in one request, so its address does not get too long

type FeeRow = {
  id: string; title: string; amount: number; due_date: string; paid_on: string | null; reminded_at: string | null;
  students: { id: string; name: string; roll_no: number; parent_phone: string | null; preferred_language: Lang; status: StudentStatus; class_id: string; classes: { name: string } };
};

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const parts = <T>(list: T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** All fees, the oldest last date first. */
export async function readFees(): Promise<Fee[]> {
  const rows: FeeRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await createDb()
      .from("fees")
      .select("id, title, amount, due_date, paid_on, reminded_at, students!inner(id, name, roll_no, parent_phone, preferred_language, status, class_id, classes!inner(name))")
      .order("id")
      .range(from, from + PAGE - 1)
      .overrideTypes<FeeRow[], { merge: false }>();
    check("read the fees", error);
    rows.push(...data!);
    if (data!.length < PAGE) break;
  }
  const today = todayInPakistan();
  return rows
    .map(({ students: s, ...fee }): Fee => {
      const about = { title: fee.title, amount: fee.amount, dueDate: fee.due_date, studentName: s.name };
      return {
        ...about, id: fee.id, paidOn: fee.paid_on, remindedAt: fee.reminded_at,
        studentId: s.id, rollNo: s.roll_no, classId: s.class_id, className: s.classes.name, status: s.status,
        waLink: fee.paid_on || s.status !== "active" ? null : whatsappLink(s.parent_phone, feeReminder(about, s.preferred_language, today)),
      };
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.className.localeCompare(b.className, "en", { numeric: true }) || a.rollNo - b.rollNo);
}

/** Adds the fee to every chosen student who does not have it yet. Gives back how many got it. */
export async function insertFees(fee: NewFee): Promise<SchoolResult<{ added: number }>> {
  const ids: string[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = createDb().from("students").select("id").eq("status", "active").order("id").range(from, from + PAGE - 1);
    if (fee.classId) query = query.eq("class_id", fee.classId);
    if (fee.studentId) query = query.eq("id", fee.studentId);
    const { data, error } = await query;
    check("read the students", error);
    ids.push(...data!.map((s) => s.id as string));
    if (data!.length < PAGE) break;
  }
  if (ids.length === 0) return { ok: false, error: "There are no students to add this fee to." };

  let added = 0;
  for (const some of parts(ids, PAGE)) {
    const { data, error } = await createDb()
      .from("fees")
      .upsert(some.map((student_id) => ({ student_id, title: fee.title, amount: fee.amount, due_date: fee.dueDate })), { onConflict: "student_id,title", ignoreDuplicates: true })
      .select("id");
    check("add the fee", error);
    added += data!.length;
  }
  return added > 0 ? { ok: true, added } : { ok: false, error: `"${fee.title}" was already added. Use another name, like the next month.` };
}

export async function savePaid(id: string, paid: boolean): Promise<SchoolResult> {
  const { data, error } = await createDb().from("fees").update({ paid_on: paid ? todayInPakistan() : null }).eq("id", id).select("id");
  check("save the fee", error);
  return data!.length > 0 ? { ok: true } : { ok: false, error: "This fee no longer exists. Open the page again." };
}

/** Deletes only fees that are not paid, so a payment is never lost. */
export async function removeUnpaid(ids: string[]): Promise<void> {
  for (const some of parts(ids, AT_ONCE)) {
    const { error } = await createDb().from("fees").delete().in("id", some).is("paid_on", null);
    check("delete the fee", error);
  }
}

/** Saves the time of the reminder. */
export async function saveReminded(ids: string[]): Promise<void> {
  for (const some of parts(ids, AT_ONCE)) {
    const { error } = await createDb().from("fees").update({ reminded_at: new Date().toISOString() }).in("id", some).is("paid_on", null);
    check("save the reminder", error);
  }
}

/** Alerts the phones that turned alerts on. Only those parents count as reminded. Gives back how many they are. */
export async function alertUnpaid(ids: string[]): Promise<number> {
  const fees: { id: string; student_id: string }[] = [];
  for (const some of parts(ids, AT_ONCE)) {
    const { data, error } = await createDb().from("fees").select("id, student_id").in("id", some).is("paid_on", null);
    check("read the fees", error);
    fees.push(...data!);
  }
  const alerted = new Set(await alertAboutFees([...new Set(fees.map((f) => f.student_id))]));
  await saveReminded(fees.filter((f) => alerted.has(f.student_id)).map((f) => f.id));
  return alerted.size;
}

/** For the parent page. Check first that this parent may see the student. */
export async function readUnpaidFees(studentId: string): Promise<ParentFee[]> {
  const { data, error } = await createDb().from("fees").select("id, title, amount, due_date").eq("student_id", studentId).is("paid_on", null).order("due_date");
  check("read the fees", error);
  const today = todayInPakistan();
  return data!.map((fee) => ({ id: fee.id, title: fee.title, amount: fee.amount, dueDate: fee.due_date, isLate: fee.due_date < today }));
}
