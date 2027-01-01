import { z } from "zod";
import { todayInPakistan } from "./register";
import { SUBJECTS, type Subject } from "./subjects";

// The rules of the homework list. The form and the server use the same ones.

/** done: true, false, or null when the teacher has not checked this student yet. */
export type HomeworkStudent = { studentId: string; rollNo: number; name: string; done: boolean | null };
export type Homework = { id: string; subject: Subject; task: string; dueDate: string; teacherName: string; students: HomeworkStudent[] };
/** What a parent sees about their own child. */
export type ParentHomework = { id: string; subject: Subject; task: string; dueDate: string; done: boolean | null };

export const homeworkForm = z.object({
  subject: z.enum(SUBJECTS, "Choose a subject."),
  task: z.string().trim().min(1, "Write the homework first.").max(500, "Use 500 letters or fewer."),
  dueDate: z.iso.date("Choose a correct date.").refine((day) => day >= todayInPakistan(), "This date has passed."),
});
export type HomeworkForm = z.input<typeof homeworkForm>;

/** Student id and whether the homework was done. Students who were not checked are left out. */
export const homeworkChecks = z.record(z.guid(), z.boolean());
