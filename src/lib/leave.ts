import { z } from "zod";
import { todayInPakistan } from "./register";

// Leave that a parent asks for a child, or a teacher asks for themselves. The forms and the server use the same rules.

export const MAX_LEAVE_DAYS = 30;
export const MAX_WAITING = 3; // requests of one person without an answer

export type LeaveStatus = "pending" | "approved" | "declined";
export type Leave = { id: string; from: string; to: string; reason: string; status: LeaveStatus; answer: string | null };

const DAY = 86_400_000;

/** Every day from the first to the last, both included. */
export function leaveDays(from: string, to: string): string[] {
  const count = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, i) => new Date(Date.parse(from) + i * DAY).toISOString().slice(0, 10));
}

/** An empty last day means one day. The codes become text in the language of the page. */
export const leaveForm = z
  .object({
    from: z.iso.date("date"),
    to: z.string(),
    reason: z.string().trim().min(3, "reason").max(300, "reason"),
  })
  .transform((leave) => ({ ...leave, to: leave.to || leave.from }))
  .pipe(z.object({ from: z.string(), to: z.iso.date("date"), reason: z.string() }))
  .refine((l) => l.from >= todayInPakistan(), "past")
  .refine((l) => l.to >= l.from, "order")
  .refine((l) => leaveDays(l.from, l.to).length <= MAX_LEAVE_DAYS, "long");
export type LeaveForm = z.input<typeof leaveForm>;

export const LEAVE_ERRORS = {
  date: { en: "Choose a correct date.", ur: "درست تاریخ چنیں۔" },
  reason: { en: "Write a short reason.", ur: "مختصر وجہ لکھیں۔" },
  past: { en: "This date has passed.", ur: "یہ تاریخ گزر چکی ہے۔" },
  order: { en: "The last day is before the first day.", ur: "آخری دن پہلے دن سے پہلے ہے۔" },
  long: { en: `Ask for ${MAX_LEAVE_DAYS} days or fewer.`, ur: `${MAX_LEAVE_DAYS} دن یا اس سے کم کی چھٹی مانگیں۔` },
  overlap: { en: "You already asked for leave on these days.", ur: "آپ ان دنوں کی چھٹی پہلے ہی مانگ چکے ہیں۔" },
  waiting: { en: "Please wait for the answer to your earlier requests.", ur: "براہِ کرم پہلے والی درخواستوں کے جواب کا انتظار کریں۔" },
} as const;
export type LeaveError = keyof typeof LEAVE_ERRORS;

/** The first thing that is wrong in a form, as a code of LEAVE_ERRORS. */
export const leaveError = (error: z.ZodError): LeaveError => {
  const code = error.issues[0]?.message ?? "";
  return code in LEAVE_ERRORS ? (code as LeaveError) : "date";
};

export const leaveAnswer = z.object({ approve: z.boolean(), answer: z.string().trim().max(200, "Use 200 letters or fewer.") });
