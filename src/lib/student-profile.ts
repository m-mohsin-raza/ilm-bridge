import { z } from "zod";
import { checkForm, mobileNumber, studentForm, type FormCheck, type StudentForm } from "./new-student";
import { todayInPakistan } from "./register";

// The rules of the school's student form, and what the school sees about a student.
// The form and the server use the same rules.

export type StudentStatus = "active" | "struck_off" | "left";
export const STATUS_LABEL: Record<StudentStatus, string> = { active: "Studying", struck_off: "Struck off", left: "Left school" };

export const GENDERS = ["girl", "boy"] as const;
export const RELATIONS = ["father", "mother", "guardian"] as const;
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

/** Only for the school, and all of it may stay empty. */
export type SchoolRecord = {
  admissionNo: string; admissionDate: string; dateOfBirth: string; address: string;
  gender: string; relation: string; otherPhone: string; bloodGroup: string; medicalNote: string; previousSchool: string;
};
export const EMPTY_RECORD: SchoolRecord = {
  admissionNo: "", admissionDate: "", dateOfBirth: "", address: "", gender: "", relation: "", otherPhone: "", bloodGroup: "", medicalNote: "", previousSchool: "",
};
/** What the school types. */
export type ProfileForm = StudentForm & SchoolRecord;

export const emptyIsNull = (text: string) => text.trim() || null;
/** A date up to today, or null if the box is empty. */
export const pastDay = z
  .string()
  .transform(emptyIsNull)
  .pipe(z.iso.date("Choose a correct date.").refine((day) => day >= "1930-01-01" && day <= todayInPakistan(), "Choose a date that is not in the future.").nullable());

const optionalText = (max: number) => z.string().transform(emptyIsNull).pipe(z.string().max(max, `Use ${max} letters or fewer.`).nullable());
const optionalChoice = <T extends readonly [string, ...string[]]>(choices: T) => z.string().transform(emptyIsNull).pipe(z.enum(choices, "Choose one from the list.").nullable());

const profileForm = studentForm.extend({
  admissionNo: optionalText(30),
  admissionDate: pastDay,
  dateOfBirth: pastDay,
  address: optionalText(200),
  gender: optionalChoice(GENDERS),
  relation: optionalChoice(RELATIONS),
  otherPhone: z.string().max(30, "Type a mobile number like 0300 1234567, or leave it empty.").transform((typed, context) => {
    const number = mobileNumber(typed);
    if (number || !typed.trim()) return number;
    context.addIssue({ code: "custom", message: "Type a mobile number like 0300 1234567, or leave it empty." });
    return z.NEVER;
  }),
  bloodGroup: optionalChoice(BLOOD_GROUPS),
  medicalNote: optionalText(300),
  previousSchool: optionalText(100),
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
