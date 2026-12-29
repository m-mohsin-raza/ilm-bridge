"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { record } from "./activity-data";
import { requireClassTeacher, requireSubject, requireTeacher } from "./auth";
import { alertClass } from "./phone-alerts";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";
import { noteForm, noticeForm, type NoticeForm } from "./share";
import { insertNote, insertNotice, newNotesLink, removeNote, removeNotice } from "./share-data";

// Each one checks the login first and never trusts what it is given.

const refresh = () => revalidatePath("/teacher/share");
const problem = (error: z.ZodError) => ({ ok: false as const, error: error.issues[0].message });

/** Saves a notice for the whole class and alerts the phones. alerted is the number of students whose parent was alerted. */
export async function addNotice(form: NoticeForm): Promise<SchoolResult<{ alerted: number }>> {
  const teacher = await requireClassTeacher();
  const checked = noticeForm.safeParse(form);
  if (!checked.success) return problem(checked.error);
  if (sampleMode) return { ok: true, alerted: 0 };
  await insertNotice(teacher.classId, checked.data);
  await record(teacher, "notices", `${teacher.className}, new notice: ${checked.data.body}`);
  const alerted = await alertClass(teacher.classId, teacher.className);
  refresh();
  return { ok: true, alerted };
}

export async function deleteNotice(id: string): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  if (!sampleMode) {
    await removeNotice(teacher.classId, z.guid().parse(id));
    await record(teacher, "notices", `${teacher.className}, deleted a notice`);
  }
  refresh();
  return { ok: true };
}

/** The boxes are subject, topic, title, and url or file. */
export async function addNote(form: FormData): Promise<SchoolResult> {
  await requireTeacher();
  const checked = noteForm.safeParse(Object.fromEntries(form));
  if (!checked.success) return problem(checked.error);
  const teacher = await requireSubject(checked.data.subject);
  if (!sampleMode) {
    await insertNote(teacher.classId, checked.data);
    await record(teacher, "notices", `${teacher.className}, new study note: ${checked.data.title} (${checked.data.subject})`);
  }
  refresh();
  return { ok: true };
}

export async function deleteNote(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (!sampleMode) {
    await removeNote(teacher.classId, z.guid().parse(id), teacher.subjects);
    await record(teacher, "notices", `${teacher.className}, deleted a study note`);
  }
  refresh();
  return { ok: true };
}

/** A new link for tuition teachers. The old one stops working. */
export async function resetNotesLink(): Promise<SchoolResult> {
  const teacher = await requireClassTeacher();
  if (!sampleMode) {
    await newNotesLink(teacher.classId);
    await record(teacher, "notices", `${teacher.className}, made a new link for tuition teachers`);
  }
  refresh();
  return { ok: true };
}
