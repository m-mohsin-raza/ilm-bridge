import { z } from "zod";
import { shortName } from "./calculate";
import { shortDate, longDate } from "./messages";
import type { StudentStatus } from "./student-profile";
import type { Lang } from "./types";

// The rules of the fee form and the text of a reminder. Only the school works with fees, never the teachers.

/** What the school types. classId "" is every class, studentId "" is every student of the class. */
export type FeeForm = { classId: string; studentId: string; title: string; amount: string; dueDate: string };

export type Fee = {
  id: string; title: string; amount: number; dueDate: string;
  paidOn: string | null; remindedAt: string | null;
  studentId: string; studentName: string; rollNo: number; classId: string; className: string; status: StudentStatus;
  waLink: string | null; // opens WhatsApp with the reminder
};
export type FeesPage = { fees: Fee[]; today: string };
/** What the parent sees: only unpaid fees of their own child. */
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
