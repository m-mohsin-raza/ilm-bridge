"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { nameOf, record } from "./activity-data";
import { requireClassTeacher, requireSubject, requireTeacher } from "./auth";
import { homeworkChecks, homeworkForm, type HomeworkForm } from "./homework";
import { insertHomework, ownHomework, removeHomework, saveHomeworkChecks } from "./homework-data";
import { leaveAnswer } from "./leave";
import { answerLeave } from "./leave-data";
import { meetingForm, type MeetingForm } from "./meetings";
import { insertSlots, removeFreeSlots, removeSlot } from "./meeting-data";
import { practiceQuestions, practiceTopic, type PracticeQuestion } from "./practice";
import { approvePracticeSet, removePractice, writePractice } from "./practice-data";
import { remarkForm } from "./remarks";
import { saveRemark } from "./remark-data";
import { sampleMode } from "./sample-mode";
import { readClassList } from "./scan-data";
import type { SchoolResult } from "./school";

// Homework, leave, practice questions and remarks of the open class.
// Each one checks the login first and never trusts what it is given.

const refresh = () => revalidatePath("/teacher", "layout");
const problem = (error: z.ZodError) => ({ ok: false as const, error: error.issues[0].message });
const GONE = { ok: false, error: "This is no longer here. Open the page again." } as const;

export async function addHomework(form: HomeworkForm): Promise<SchoolResult> {
  await requireTeacher();
  const checked = homeworkForm.safeParse(form);
  if (!checked.success) return problem(checked.error);
  const teacher = await requireSubject(checked.data.subject);
  if (!sampleMode) {
    await insertHomework(teacher, checked.data);
    await record(teacher, "notices", `${teacher.className}, ${checked.data.subject} homework: ${checked.data.task}`);
  }
  refresh();
  return { ok: true };
}

/** Saves who did the homework and who did not. */
export async function checkHomework(id: string, checks: Record<string, boolean>): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const checked = homeworkChecks.parse(checks);
  if (!sampleMode) {
    const homework = await ownHomework(teacher, z.guid().parse(id));
    if (!homework) return GONE;
    const saved = await saveHomeworkChecks(teacher.classId, id, checked);
    await record(teacher, "notices", `${teacher.className}, checked ${homework.subject} homework of ${saved} students`);
  }
  refresh();
  return { ok: true };
}

export async function deleteHomework(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (!sampleMode) {
    const homework = await ownHomework(teacher, z.guid().parse(id));
    if (!homework) return GONE;
    await removeHomework(id);
    await record(teacher, "notices", `${teacher.className}, deleted ${homework.subject} homework: ${homework.task}`);
  }
  refresh();
  return { ok: true };
}

/** AI writes the questions. They wait as a draft until the teacher approves them. */
export async function makePractice(form: { subject: string; topic: string }): Promise<SchoolResult> {
  await requireTeacher();
  const checked = practiceTopic.safeParse(form);
  if (!checked.success) return problem(checked.error);
  const teacher = await requireSubject(checked.data.subject);
  if (!sampleMode) {
    try {
      await writePractice(teacher, checked.data);
    } catch (error) {
      console.error("Could not write practice questions:", error);
      return { ok: false, error: "The AI did not answer. Please try again in a minute." };
    }
  }
  refresh();
  return { ok: true };
}

export async function approvePractice(id: string, questions: PracticeQuestion[]): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const checked = practiceQuestions.safeParse(questions);
  if (!checked.success) return problem(checked.error);
  if (!sampleMode) {
    if (!(await approvePracticeSet(teacher, z.guid().parse(id), checked.data))) return GONE;
    await record(teacher, "notices", `${teacher.className}, approved practice questions`);
  }
  refresh();
  return { ok: true };
}

export async function deletePractice(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (!sampleMode) {
    await removePractice(teacher, z.guid().parse(id));
    await record(teacher, "notices", `${teacher.className}, deleted practice questions`);
  }
  refresh();
  return { ok: true };
}

export async function answerLeaveRequest(id: string, approve: boolean, answer: string): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  const checked = leaveAnswer.safeParse({ approve, answer });
  if (!checked.success) return problem(checked.error);
  if (!sampleMode) {
    const done = await answerLeave(teacher.classId, z.guid().parse(id), checked.data.approve, checked.data.answer || null, teacher.name);
    if (!done) return { ok: false, error: "This request was already answered. Open the page again." };
    await record(teacher, "attendance", async () => `${checked.data.approve ? "Approved" : "Declined"} leave of ${await nameOf.student(done.studentId)}`);
  }
  refresh();
  return { ok: true };
}

/** What the class teacher writes on a report card. An empty text takes it off. */
export async function writeRemark(studentId: string, about: string, body: string): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  const checked = remarkForm.safeParse({ about, body });
  if (!checked.success) return problem(checked.error);
  if (!sampleMode) {
    if (!(await readClassList(teacher.classId)).some((s) => s.studentId === studentId)) return GONE;
    await saveRemark(studentId, checked.data.about, checked.data.body, teacher.name);
    await record(teacher, "students", async () => `${checked.data.body ? "Wrote" : "Removed"} the remark of ${await nameOf.student(studentId)}`);
  }
  refresh();
  return { ok: true };
}

// ---- Times to meet parents ----

export async function addMeetings(form: MeetingForm): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  const checked = meetingForm.safeParse(form);
  if (!checked.success) return problem(checked.error);
  if (!sampleMode) {
    if ((await insertSlots(teacher.classId, checked.data)) === "clash") return { ok: false, error: "Some of these times are already offered on this day." };
    await record(teacher, "calendar", `${teacher.className}, offered ${checked.data.length} meeting times on ${checked.data[0].date}`);
  }
  refresh();
  return { ok: true };
}

export async function deleteMeeting(id: string): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  if (!sampleMode) await removeSlot(teacher.classId, z.guid().parse(id));
  refresh();
  return { ok: true };
}

export async function deleteFreeMeetings(date: string): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  if (!sampleMode) await removeFreeSlots(teacher.classId, z.iso.date().parse(date));
  refresh();
  return { ok: true };
}
