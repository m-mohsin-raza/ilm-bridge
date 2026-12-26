import { z } from "zod";
import type { Lang } from "./types";

// The rules of the "Add a student" form. The form and the server use the same ones.

/** What the teacher types. Everything is text until it is checked. */
export type StudentForm = { classId: string; name: string; rollNo: string; parentName: string; parentPhone: string; language: Lang };
export type StudentErrors = Partial<Record<keyof StudentForm, string>>;
export type AddStudentResult = { ok: true; id: string | null } | { ok: false; errors: StudentErrors };

/** "0300 1234567", "+92 300 1234567" and "3001234567" all become "923001234567". Null if it is not a Pakistani mobile number. */
export function mobileNumber(typed: string): string | null {
  const digits = typed.replace(/[\s().-]/g, "").replace(/^(\+|00)/, "");
  const national = /^(?:92)?0?(3\d{9})$/.exec(digits);
  return national ? `92${national[1]}` : null;
}

export const personName = (who: string) =>
  z.string()
    .transform((text) => text.trim().replace(/\s+/g, " "))
    .pipe(
      z.string()
        .min(2, `Type ${who} name.`)
        .max(60, "This name is too long. Use 60 letters or fewer.")
        .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, "Use letters only, without numbers or signs."),
    );

export const studentForm = z.object({
  classId: z.string().min(1).max(64),
  name: personName("the student's"),
  rollNo: z.string().trim().regex(/^[1-9]\d{0,2}$/, "Type a roll number from 1 to 999.").transform(Number),
  parentName: personName("the parent's"),
  parentPhone: z.string().max(30, "Type a mobile number like 0300 1234567.").transform((text, context) => {
    const number = mobileNumber(text);
    if (number) return number;
    context.addIssue({ code: "custom", message: "Type a mobile number like 0300 1234567." });
    return z.NEVER;
  }),
  language: z.enum(["ur", "en"]),
});

export type NewStudent = z.output<typeof studentForm>;

/** The checked form, or one message for each box that is wrong. */
export type FormCheck<Checked, Form> = { ok: true; student: Checked } | { ok: false; errors: Partial<Record<keyof Form, string>> };

export function checkForm<Checked, Form>(rules: z.ZodType<Checked>, form: unknown): FormCheck<Checked, Form> {
  const result = rules.safeParse(form);
  if (result.success) return { ok: true, student: result.data };
  const errors: Partial<Record<keyof Form, string>> = {};
  for (const issue of result.error.issues) {
    const box = issue.path[0] as keyof Form | undefined;
    if (box) errors[box] ??= issue.message;
  }
  return { ok: false, errors };
}

export const checkStudent = (form: unknown): FormCheck<NewStudent, StudentForm> => checkForm<NewStudent, StudentForm>(studentForm, form);
