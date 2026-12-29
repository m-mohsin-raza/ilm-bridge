import { z } from "zod";
import { mobileNumber, personName } from "./new-student";
import { emptyIsNull, GENDERS, pastDay, type StudentStatus } from "./student-profile";

// A teacher cannot change the student list. They ask the school with this form. The form and the server use the same rules.

export const REASONS = ["not_in_list", "struck_off", "other_class", "take_off", "other"] as const;
export type Reason = (typeof REASONS)[number];
export const REASON_LABEL: Record<Reason, string> = {
  not_in_list: "Admission is done, but the name is not in my list",
  struck_off: "Was struck off or left, and is back now",
  other_class: "Is in the list of another class",
  take_off: "Is in my list, but has left or does not belong here",
  other: "Something else",
};
/** The same reasons, short, for the school. */
export const REASON_SHORT: Record<Reason, string> = {
  not_in_list: "New admission", struck_off: "Back in school", other_class: "Wrong class", take_off: "Take off the list", other: "Other",
};

export type RequestForm = {
  classId: string; reason: Reason; name: string; parentName: string; parentPhone: string;
  rollNo: string; admissionNo: string; gender: string; dateOfBirth: string; note: string;
};
export type RequestErrors = Partial<Record<keyof RequestForm, string>>;

const text = (max: number) => z.string().transform(emptyIsNull).pipe(z.string().max(max, `Use ${max} letters or fewer.`).nullable());

const requestForm = z
  .object({
    classId: z.guid(),
    reason: z.enum(REASONS),
    name: personName("the student's"),
    parentName: z.string().transform(emptyIsNull).pipe(personName("the parent's").nullable()),
    parentPhone: z.string().max(30).transform((typed, context) => {
      const number = mobileNumber(typed);
      if (number || !typed.trim()) return number;
      context.addIssue({ code: "custom", message: "Type a mobile number like 0300 1234567." });
      return z.NEVER;
    }),
    rollNo: z.string().transform(emptyIsNull).pipe(z.string().regex(/^[1-9]\d{0,2}$/, "Type a roll number from 1 to 999.").transform(Number).nullable()),
    admissionNo: text(30),
    gender: z.string().transform(emptyIsNull).pipe(z.enum(GENDERS).nullable()),
    dateOfBirth: pastDay,
    note: text(300),
  })
  .superRefine((r, context) => {
    const need = (path: keyof RequestForm, message: string) => context.addIssue({ code: "custom", path: [path], message });
    if (r.reason === "not_in_list") {
      if (!r.admissionNo) need("admissionNo", "Type the admission number. A child without one must first take admission at the school office.");
      if (!r.parentName) need("parentName", "Type the parent's name.");
      if (!r.parentPhone) need("parentPhone", "Type the parent's mobile number.");
    }
    if ((r.reason === "other" || r.reason === "take_off") && !r.note) need("note", "Write a few words, so the school knows what to do.");
  });
export type CheckedRequest = z.output<typeof requestForm>;

export function checkRequest(form: unknown): { ok: true; request: CheckedRequest } | { ok: false; errors: RequestErrors } {
  const result = requestForm.safeParse(form);
  if (result.success) return { ok: true, request: result.data };
  const errors: RequestErrors = {};
  for (const issue of result.error.issues) errors[issue.path[0] as keyof RequestForm] ??= issue.message;
  return { ok: false, errors };
}

export type RequestStatus = "pending" | "done" | "declined";
export type StudentRequest = {
  id: string; classId: string; className: string; teacherName: string; reason: Reason;
  name: string; parentName: string; parentPhone: string; rollNo: string; admissionNo: string; gender: string; dateOfBirth: string;
  note: string; status: RequestStatus; answer: string; date: string;
};

type Listed = { name: string; admissionNo: string; className: string; classId: string; status: StudentStatus };
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\d]/gu, "");

/** Students who may be the one the teacher means: the same admission number or the same name. */
export function sameStudents<T extends Listed>(request: Pick<StudentRequest, "name" | "admissionNo">, students: T[]): T[] {
  const number = plain(request.admissionNo);
  return students.filter((s) => (number !== "" && plain(s.admissionNo) === number) || plain(s.name) === plain(request.name)).slice(0, 5);
}
