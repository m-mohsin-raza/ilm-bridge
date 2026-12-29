import { z } from "zod";
import { SUBJECTS, type Subject } from "./subjects";
import { timetableForm, type Timetable } from "./timetable";
import { mobileNumber, personName } from "./new-student";
import { POSITIONS, type Position } from "./positions";
import { emptyIsNull, pastDay } from "./student-profile";

// The rules of the school portal forms. The forms and the server use the same ones.

export const GRADES = ["Nursery", "KG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
export const SECTIONS = ["A", "B", "C", "D", "E", "F"] as const;

export const MIN_PASSWORD = 8;

export type ClassForm = { grade: string; section: string };
/** Teacher ids. null: nobody yet. */
export type Assignment = { classTeacher: string | null; subjects: Record<Subject, string | null> };
export const NO_TEACHERS = Object.fromEntries(SUBJECTS.map((s) => [s, null])) as Record<Subject, string | null>;
/** taught: the subjects of this class. The others have no teacher. */
export type ClassDetails = ClassForm & Assignment & { room: string; taught: Subject[]; timetable: Timetable };

export type SchoolClass = { id: string; name: string; students: number; room: string; taught: Subject[]; timetable: Timetable } & Assignment;
/** What the school types. Everything is text until it is checked. */
export type TeacherForm = {
  name: string; email: string; phone: string;
  position: Position; department: string; responsibilities: string;
  qualification: string; experience: string; joiningDate: string;
  dateOfBirth: string; emergencyPhone: string; address: string;
};
/** Everyone who works here: the principal, the teachers and the interns. */
/** photo is a web address. */
export type SchoolTeacher = { id: string; active: boolean; photo: string | null } & TeacherForm;
/** What teachers may change about themselves. The rest belongs to the school. */
export type OwnForm = Pick<TeacherForm, "phone" | "emergencyPhone" | "dateOfBirth" | "address">;
export type School = { classes: SchoolClass[]; teachers: SchoolTeacher[] };

/** error is ready to show to the school. */
export type SchoolResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const classForm = z.object({ grade: z.enum(GRADES), section: z.enum(SECTIONS) });

/** "Class 6-A", or "KG-A". Throws if the grade or section is not in the lists. */
export function className(form: ClassForm): string {
  const { grade, section } = classForm.parse(form);
  return `${/^\d/.test(grade) ? "Class " : ""}${grade}-${section}`;
}

/** "Class 6-A" as grade 6 and section A. */
export function splitName(name: string): ClassForm {
  const [, grade, section] = /^(?:Class )?(\w+)-([A-Z])$/.exec(name) ?? [];
  return { grade: GRADES.find((g) => g === grade) ?? "1", section: SECTIONS.find((s) => s === section) ?? "A" };
}

const teacherId = z.guid().nullable();
export const assignment = z.object({
  classTeacher: teacherId,
  subjects: z.object(Object.fromEntries(SUBJECTS.map((s) => [s, teacherId])) as Record<Subject, typeof teacherId>),
});

/** The whole popup of a class. Teachers and lessons of subjects that are not taught are left out. */
export const classDetails = classForm
  .extend({
    room: z.string().trim().max(30, "Use 30 letters or fewer for the room."),
    taught: z.array(z.enum(SUBJECTS)).min(1, "Choose at least one subject.").transform((chosen) => SUBJECTS.filter((s) => chosen.includes(s))),
    timetable: timetableForm,
    ...assignment.shape,
  })
  .transform((c) => ({
    ...c,
    name: className(c),
    subjects: Object.fromEntries(SUBJECTS.map((s) => [s, c.taught.includes(s) ? c.subjects[s] : null])) as Assignment["subjects"],
    timetable: c.timetable.map((p) => ({ ...p, subjects: p.subjects.map((s) => (s && !p.isBreak && c.taught.includes(s) ? s : null)) })),
  }));
export type CheckedClass = z.output<typeof classDetails>;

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
  position: z.enum(POSITIONS, "Choose a position."),
  department: optionalText(60, "department"),
  responsibilities: optionalText(200, "responsibilities"),
  qualification: optionalText(100, "qualification"),
  experience: z.string().transform(emptyIsNull).pipe(z.string().regex(/^([0-5]?\d|60)$/, "Type the experience in years, from 0 to 60.").transform(Number).nullable()),
  joiningDate: pastDay,
  dateOfBirth: pastDay,
  emergencyPhone: z.string().transform(emptyIsNull).pipe(mobile("Type the emergency number like 0300 1234567, or leave it empty.").nullable()),
  address: optionalText(200, "address"),
});
export type TeacherDetails = z.output<typeof teacherDetails>;
export const ownDetails = teacherDetails.pick({ phone: true, emergencyPhone: true, dateOfBirth: true, address: true });
export type OwnDetails = z.output<typeof ownDetails>;
export const teacherForm = teacherDetails.extend({
  email: z.string().trim().toLowerCase().pipe(z.email("Type a correct email address.").max(254)),
});
