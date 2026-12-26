import { z } from "zod";
import { checkForm, studentForm, type FormCheck, type StudentForm } from "./new-student";
import { todayInPakistan } from "./register";

// The rules of the school's student form, and what the school sees about a student.
// The form and the server use the same rules.

export type StudentStatus = "active" | "struck_off" | "left";
export const STATUS_LABEL: Record<StudentStatus, string> = { active: "Studying", struck_off: "Struck off", left: "Left school" };

/** What the school types. The last four may stay empty. */
export type ProfileForm = StudentForm & { admissionNo: string; admissionDate: string; dateOfBirth: string; address: string };

export const emptyIsNull = (text: string) => text.trim() || null;
/** A date up to today, or null if the box is empty. */
export const pastDay = z
  .string()
  .transform(emptyIsNull)
  .pipe(z.iso.date("Choose a correct date.").refine((day) => day >= "1930-01-01" && day <= todayInPakistan(), "Choose a date that is not in the future.").nullable());

const profileForm = studentForm.extend({
  admissionNo: z.string().transform(emptyIsNull).pipe(z.string().max(30, "Use 30 letters or fewer.").nullable()),
  admissionDate: pastDay,
  dateOfBirth: pastDay,
  address: z.string().transform(emptyIsNull).pipe(z.string().max(200, "Use 200 letters or fewer.").nullable()),
});
export type Profile = z.output<typeof profileForm>;

export const checkProfile = (form: unknown): FormCheck<Profile, ProfileForm> => checkForm<Profile, ProfileForm>(profileForm, form);

/** One row in the school's list of all students. */
export type SchoolStudent = {
  id: string; name: string; rollNo: number;
  classId: string; className: string;
  parentName: string; phone: string; admissionNo: string;
  status: StudentStatus;
};

/** Everything the school can see and change about one student. */
export type StudentProfile = {
  id: string;
  className: string;
  parentToken: string;
  status: StudentStatus;
  statusDate: string | null;
  statusNote: string | null;
  form: ProfileForm;
};
