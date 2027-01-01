import "server-only";
import { feeBalance, feeReminder, type Fee, type NewFee, type ParentFee, type Payment, type PaymentMethod } from "./fees";
import { whatsappLink } from "./messages";
import { alertAboutFees } from "./phone-alerts";
import { todayInPakistan } from "./register";
import type { SchoolResult } from "./school";
import type { StudentStatus } from "./student-profile";
import { createDb } from "./supabase/server";
import type { Lang } from "./types";

// Nothing here checks the login, so only call it after requireAdmin(). readUnpaidFees() is for the parent page.

const PAGE = 1000; // Supabase gives back at most this many rows at a time
const PAYMENTS = "fee_payments(id, receipt_no, amount, paid_on, cancelled_at)";
const AT_ONCE = 200; // ids in one request, so its address does not get too long

type PaymentRow = { id: string; receipt_no: number; amount: number; paid_on: string; cancelled_at: string | null };
const toPayments = (rows: PaymentRow[]): Payment[] => rows.map((p) => ({ id: p.id, receiptNo: p.receipt_no, amount: p.amount, paidOn: p.paid_on, cancelled: p.cancelled_at !== null })).sort((a, b) => b.receiptNo - a.receiptNo);

type FeeRow = {
  discount: number; discount_note: string | null; fee_payments: PaymentRow[];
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
      .select(`id, title, amount, discount, discount_note, due_date, paid_on, reminded_at, ${PAYMENTS}, students!inner(id, name, roll_no, parent_phone, preferred_language, status, class_id, classes!inner(name))`)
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
      const payments = toPayments(fee.fee_payments);
      const balance = feeBalance(fee, payments);
      const about = { title: fee.title, amount: fee.amount, dueDate: fee.due_date, studentName: s.name };
      return {
        ...about, ...balance, payments, discount: fee.discount, discountNote: fee.discount_note ?? "", id: fee.id, paidOn: fee.paid_on, remindedAt: fee.reminded_at,
        studentId: s.id, rollNo: s.roll_no, classId: s.class_id, className: s.classes.name, status: s.status,
        waLink: fee.paid_on || s.status !== "active" ? null : whatsappLink(s.parent_phone, feeReminder({ ...about, amount: balance.left }, s.preferred_language, today)),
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

// The database functions take turns on one fee, so the same money is never taken twice.
const PROBLEMS: Record<string, string> = {
  gone: "This is no longer here. Open the page again.",
  paid: "This fee is already paid. Open the page again.",
  too_much: "This is more than what is left to pay.",
};
const problem = (error: { message: string }, step: string) => {
  const text = PROBLEMS[error.message];
  if (!text) throw new Error(`Could not ${step}: ${error.message}`);
  return { ok: false as const, error: text };
};

/** left: what the parent still has to pay afterwards. */
export async function insertPayment(feeId: string, pay: { amount: number; paidOn: string; method: PaymentMethod }, receivedBy: string): Promise<SchoolResult<{ receiptId: string; left: number }>> {
  const { data, error } = await createDb().rpc("pay_fee", { p_fee: feeId, p_amount: pay.amount, p_paid_on: pay.paidOn, p_method: pay.method, p_by: receivedBy });
  if (error) return problem(error, "save the payment");
  return { ok: true, receiptId: data as string, left: (await readPayment(data as string))?.left ?? 0 };
}

export async function cancelPayment(id: string): Promise<SchoolResult<{ feeId: string }>> {
  const { data, error } = await createDb().rpc("cancel_payment", { p_payment: id });
  return error ? problem(error, "cancel the payment") : { ok: true, feeId: data as string };
}

export async function saveDiscount(feeId: string, amount: number, note: string): Promise<SchoolResult> {
  const { error } = await createDb().rpc("set_discount", { p_fee: feeId, p_discount: amount, p_note: amount > 0 && note ? note : null, p_day: todayInPakistan() });
  return error ? problem(error, "save the discount") : { ok: true };
}

type ReceiptRow = PaymentRow & {
  method: PaymentMethod; received_by: string;
  fees: { title: string; amount: number; discount: number; discount_note: string | null; paid_on: string | null; fee_payments: PaymentRow[]; students: { name: string; roll_no: number; classes: { name: string } } };
};

/** One receipt. left is what is open today, not on the day of the receipt. */
export async function readPayment(id: string) {
  const { data, error } = await createDb().from("fee_payments")
    .select(`id, receipt_no, amount, paid_on, cancelled_at, method, received_by, fees!inner(title, amount, discount, discount_note, paid_on, ${PAYMENTS}, students!inner(name, roll_no, classes!inner(name)))`)
    .eq("id", id).maybeSingle().overrideTypes<ReceiptRow, { merge: false }>();
  check("read the receipt", error);
  if (!data) return null;
  const { fees: fee } = data;
  return {
    receiptNo: data.receipt_no, amount: data.amount, paidOn: data.paid_on, method: data.method, receivedBy: data.received_by, cancelled: data.cancelled_at !== null,
    title: fee.title, fee: fee.amount, discount: fee.discount, discountNote: fee.discount_note ?? "", left: feeBalance(fee, toPayments(fee.fee_payments)).left,
    studentName: fee.students.name, rollNo: fee.students.roll_no, className: fee.students.classes.name,
  };
}

/** Which of these fees have receipts, also cancelled ones. */
async function withReceipts(ids: string[]): Promise<Set<string>> {
  const { data, error } = await createDb().from("fee_payments").select("fee_id").in("fee_id", ids);
  check("read the payments", error);
  return new Set(data!.map((p) => p.fee_id as string));
}

/** Only for fees that were marked as paid before receipts existed. */
export async function savePaid(id: string, paid: boolean): Promise<SchoolResult> {
  if ((await withReceipts([id])).size > 0) return { ok: false, error: "This fee has receipts. Cancel a receipt instead." };
  const { data, error } = await createDb().from("fees").update({ paid_on: paid ? todayInPakistan() : null }).eq("id", id).select("id");
  check("save the fee", error);
  return data!.length > 0 ? { ok: true } : { ok: false, error: "This fee no longer exists. Open the page again." };
}

/** Deletes only fees without any receipt that are not paid, so a payment is never lost. Gives back how many were deleted. */
export async function removeUnpaid(ids: string[]): Promise<number> {
  let deleted = 0;
  for (const some of parts(ids, AT_ONCE)) {
    const keep = await withReceipts(some);
    const empty = some.filter((id) => !keep.has(id));
    if (empty.length === 0) continue;
    const { data, error } = await createDb().from("fees").delete().in("id", empty).is("paid_on", null).select("id");
    check("delete the fee", error);
    deleted += data!.length;
  }
  return deleted;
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
  const { data, error } = await createDb().from("fees").select(`id, title, amount, discount, paid_on, due_date, ${PAYMENTS}`).eq("student_id", studentId).is("paid_on", null).order("due_date");
  check("read the fees", error);
  const today = todayInPakistan();
  return data!.map((fee) => ({ id: fee.id, title: fee.title, amount: feeBalance(fee, toPayments(fee.fee_payments as PaymentRow[])).left, dueDate: fee.due_date, isLate: fee.due_date < today }));
}
