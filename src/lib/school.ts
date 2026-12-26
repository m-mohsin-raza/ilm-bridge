import { z } from "zod";
import { SUBJECTS, type Subject } from "./subjects";
import { mobileNumber, personName } from "./new-student";
import { emptyIsNull, pastDay } from "./student-profile";

// The rules of the school portal forms. The forms and the server use the same ones.

export const GRADES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
export const SECTIONS = ["A", "B", "C", "D", "E", "F"] as const;

export const MIN_PASSWORD = 8;

export type ClassForm = { grade: string; section: string };
/** Teacher ids. null: nobody yet. */
export type Assignment = { classTeacher: string | null; subjects: Record<Subject, string | null> };

export type SchoolClass = { id: string; name: string; students: number } & Assignment;
/** What the school types. Everything is text until it is checked. */
export type TeacherForm = {
  name: string; email: string; phone: string;
  qualification: string; experience: string; joiningDate: string;
  dateOfBirth: string; emergencyPhone: string; address: string;
};
export type SchoolTeacher = { id: string; active: boolean } & TeacherForm;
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

const mobile = (message: string) =>
  z.string().max(30, message).transform((text, context) => {
    const number = mobileNumber(text);
    if (number) return number;
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  });
const optionalText = (max: number, what: string) => z.string().transform(emptyIsNull).pipe(z.string().max(max, `Use ${max} letters or fewer for the ${what}.`).nullable());

/** Everything that can be changed later. The email cannot, because it is the login. */
export const teacherDetails = z.object({
  name: personName("the teacher's"),
  phone: mobile("Type the teacher's WhatsApp number, like 0300 1234567."),
  qualification: optionalText(100, "qualification"),
  experience: z.string().transform(emptyIsNull).pipe(z.string().regex(/^([0-5]?\d|60)$/, "Type the experience in years, from 0 to 60.").transform(Number).nullable()),
  joiningDate: pastDay,
  dateOfBirth: pastDay,
  emergencyPhone: z.string().transform(emptyIsNull).pipe(mobile("Type the emergency number like 0300 1234567, or leave it empty.").nullable()),
  address: optionalText(200, "address"),
});
export type TeacherDetails = z.output<typeof teacherDetails>;
export const teacherForm = teacherDetails.extend({
  email: z.string().trim().toLowerCase().pipe(z.email("Type a correct email address.").max(254)),
});
