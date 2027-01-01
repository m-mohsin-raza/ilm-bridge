import { z } from "zod";
import { mobileNumber, personName } from "./new-student";
import { todayInPakistan } from "./register";
import { GRADES } from "./school";
import { GENDERS, RELATIONS } from "./student-profile";

// The admission form on the public page. The form and the server use the same rules.

/** Everything is text until it is checked. website: a box that people cannot see. Only a robot fills it in. */
export type AdmissionForm = {
  studentName: string; gender: string; dateOfBirth: string; classWanted: string; previousSchool: string;
  parentName: string; relation: string; parentPhone: string; address: string; note: string; website: string;
};
export const EMPTY_ADMISSION: AdmissionForm = { studentName: "", gender: "", dateOfBirth: "", classWanted: "", previousSchool: "", parentName: "", relation: "", parentPhone: "", address: "", note: "", website: "" };

const text = (max: number) => z.string().trim().max(max, `Use ${max} letters or fewer.`);
const PHONE = "Type a mobile number like 0300 1234567.";
export const admissionForm = z.object({
  studentName: personName("the child's"),
  gender: z.enum(GENDERS, "Choose girl or boy."),
  dateOfBirth: z.iso.date("Choose the date of birth.").refine((d) => d <= todayInPakistan() && d >= "1990-01-01", "Choose a correct date of birth."),
  classWanted: z.enum(GRADES, "Choose a class."),
  previousSchool: text(100),
  parentName: personName("the parent's"),
  relation: z.enum(RELATIONS, "Choose who you are to the child."),
  parentPhone: z.string().max(30, PHONE).transform((typed, context) => {
    const number = mobileNumber(typed);
    if (number) return number;
    context.addIssue({ code: "custom", message: PHONE });
    return z.NEVER;
  }),
  address: text(200),
  note: text(500),
  website: z.string().max(200),
});
export type CheckedAdmission = z.output<typeof admissionForm>;

export type AdmissionStatus = "pending" | "accepted" | "declined";
export const ADMISSION_STATUS: Record<AdmissionStatus, string> = { pending: "Waiting", accepted: "Accepted", declined: "Not accepted" };
export type Admission = {
  id: string; date: string; status: AdmissionStatus; answer: string | null;
  studentName: string; gender: string; dateOfBirth: string; classWanted: string; previousSchool: string;
  parentName: string; relation: string; parentPhone: string; address: string; note: string;
};
export const showGrade = (grade: string) => (/^\d/.test(grade) ? `Class ${grade}` : grade);
