import { z } from "zod";
import { shortName } from "./calculate";
import { shortDate, longDate } from "./messages";
import { todayInPakistan } from "./register";
import type { StudentStatus } from "./student-profile";
import type { Lang } from "./types";

// The rules of the fee form and the text of a reminder. Only the school works with fees, never the teachers.

/** What the school types. classId "" is every class, studentId "" is every student of the class. */
export type FeeForm = { classId: string; studentId: string; title: string; amount: string; dueDate: string };

export const METHOD_LABEL = { cash: "Cash", bank: "Bank", online: "Easypaisa, JazzCash or online", other: "Other" } as const;
export type PaymentMethod = keyof typeof METHOD_LABEL;
/** A wrong payment is cancelled, never deleted. */
export type Payment = { id: string; receiptNo: number; amount: number; paidOn: string; cancelled: boolean };

/** amount is the full fee. left is what the parent still has to pay, after the discount and the payments. */
export type Fee = {
  discount: number; discountNote: string; paid: number; left: number; payments: Payment[];
  id: string; title: string; amount: number; dueDate: string;
  paidOn: string | null; remindedAt: string | null;
  studentId: string; studentName: string; rollNo: number; classId: string; className: string; status: StudentStatus;
  waLink: string | null; // opens WhatsApp with the reminder
};
export type FeesPage = { fees: Fee[]; today: string };
/** What the parent sees: only unpaid fees of their own child. amount is what is left to pay. */
export type ParentFee = Pick<Fee, "id" | "title" | "amount" | "dueDate"> & { isLate: boolean };

const idOrAll = z.union([z.literal(""), z.guid()]);

export const feeForm = z.object({
  classId: idOrAll,
  studentId: idOrAll,
  title: z.string().transform((t) => t.trim().replace(/\s+/g, " ")).pipe(z.string().min(2, "Type a name for the fee, like January fee.").max(60, "Use 60 letters or fewer for the name.")),
  amount: z.string().transform((t) => t.replace(/[,\s]/g, "")).pipe(z.string().regex(/^[1-9]\d{0,6}$/, "Type the amount in rupees, like 3000.").transform(Number)),
  dueDate: z.iso.date("Choose the last date to pay.").refine((day) => day >= "2020-01-01" && day <= "2100-01-01", "Choose a correct date."),
});
export type NewFee = z.output<typeof feeForm>;

const money = (message: string, pattern: RegExp) => z.string().transform((t) => t.replace(/[,\s]/g, "")).pipe(z.string().regex(pattern, message).transform(Number));
export const paymentForm = z.object({
  amount: money("Type the amount in rupees, like 3000.", /^[1-9]\d{0,6}$/),
  paidOn: z.iso.date("Choose a correct date.").refine((day) => day >= "2020-01-01" && day <= todayInPakistan(), "Choose today or an earlier day."),
  method: z.enum(["cash", "bank", "online", "other"]),
});
export type PaymentForm = z.input<typeof paymentForm>;
/** An empty amount takes the discount off. */
export const discountForm = z.object({
  amount: z.string().transform((t) => t.trim() || "0").pipe(money("Type the discount in rupees, like 500.", /^\d{1,7}$/)),
  note: z.string().trim().max(80, "Use 80 letters or fewer for the reason."),
});
export type DiscountForm = z.input<typeof discountForm>;

/** What is paid and what is left. A fee with a paid day has nothing left, also if it has no receipts. */
export function feeBalance(fee: { amount: number; discount: number; paid_on: string | null }, payments: { amount: number; cancelled: boolean }[]) {
  const received = payments.reduce((sum, p) => sum + (p.cancelled ? 0 : p.amount), 0);
  const toPay = fee.amount - fee.discount;
  return fee.paid_on ? { paid: toPay, left: 0 } : { paid: received, left: toPay - received };
}

export const rupees = (amount: number) => amount.toLocaleString("en-US");

/** The WhatsApp text. Kind, and right also for a parent who has just paid. */
export function feeReminder(fee: { title: string; amount: number; dueDate: string; studentName: string }, language: Lang, today: string): string {
  const late = fee.dueDate < today;
  if (language === "ur") {
    return [
      "السلام علیکم",
      `${fee.studentName} کی فیس (${fee.title}) ابھی باقی ہے۔`,
      `رقم: ${rupees(fee.amount)} روپے`,
      `${late ? "آخری تاریخ گزر چکی ہے" : "آخری تاریخ"}: ${longDate(fee.dueDate, "ur")}`,
      "اگر آپ فیس دے چکے ہیں تو اس پیغام کو نظر انداز کر دیں۔ شکریہ",
      // An invisible mark keeps Urdu right to left, even when a line starts with an English name.
    ].map((line) => `\u200f${line}`).join("\n\n");
  }
  return [
    "Assalam-o-Alaikum,",
    `This is a reminder that the ${fee.title} for ${shortName(fee.studentName)} is not paid yet.`,
    `Amount: Rs ${rupees(fee.amount)}\n${late ? "It was due on" : "Please pay by"} ${shortDate(fee.dueDate)}.`,
    "If you have already paid, please ignore this message. Thank you.",
  ].join("\n\n");
}
