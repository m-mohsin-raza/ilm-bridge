import { z } from "zod";
import { SUBJECTS, type Subject } from "./subjects";
import { mobileNumber, personName } from "./new-student";

// The rules of the school portal forms. The forms and the server use the same ones.

export const GRADES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
export const SECTIONS = ["A", "B", "C", "D", "E", "F"] as const;

export const MIN_PASSWORD = 8;

export type ClassForm = { grade: string; section: string };
/** Teacher ids. null: nobody yet. */
export type Assignment = { classTeacher: string | null; subjects: Record<Subject, string | null> };

export type SchoolClass = { id: string; name: string; students: number } & Assignment;
export type SchoolTeacher = { id: string; name: string; email: string; phone: string; active: boolean };
export type TeacherForm = { name: string; phone: string };
export type School = { classes: SchoolClass[]; teachers: SchoolTeacher[] };

/** error is ready to show to the school. */
export type SchoolResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const classForm = z.object({ grade: z.enum(GRADES), section: z.enum(SECTIONS) });

/** "Class 6-A". Throws if the grade or section is not in the lists. */
export function className(form: ClassForm): string {
  const { grade, section } = classForm.parse(form);
  return `Class ${grade}-${section}`;
}

const teacherId = z.guid().nullable();
export const assignment = z.object({
  classTeacher: teacherId,
  subjects: z.object(Object.fromEntries(SUBJECTS.map((s) => [s, teacherId])) as Record<Subject, typeof teacherId>),
});

/** The part that can be changed later. The phone may stay empty. */
export const teacherDetails = z.object({
  name: personName("the teacher's"),
  phone: z.string().max(30).transform((text, context) => {
    if (!text.trim()) return null;
    const number = mobileNumber(text);
    if (number) return number;
    context.addIssue({ code: "custom", message: "Type a mobile number like 0300 1234567, or leave it empty." });
    return z.NEVER;
  }),
});
export const teacherForm = teacherDetails.extend({
  email: z.string().trim().toLowerCase().pipe(z.email("Type a correct email address.").max(254)),
});
