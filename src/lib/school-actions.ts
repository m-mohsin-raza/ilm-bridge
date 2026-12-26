"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "./auth";
import { sampleMode } from "./sample-mode";
import { assignment, className, teacherForm, teacherName, type Assignment, type ClassForm, type SchoolResult } from "./school";
import { changeTeacher, insertClass, insertTeacher, removeClass, resetPassword, saveAssignment, updateClassName } from "./school-data";

// What the buttons in the school portal call. Each one checks that the school is logged in.
// They throw if something could not be saved. In sample mode nothing is saved.

const guid = z.guid();
const SAMPLE_PASSWORD = "sample-password";
const refresh = () => revalidatePath("/school", "layout");

async function change(save: () => Promise<SchoolResult>): Promise<SchoolResult> {
  if (sampleMode) return { ok: true };
  const result = await save();
  refresh();
  return result;
}

export async function addClass(form: ClassForm): Promise<SchoolResult> {
  await requireAdmin();
  const name = className(form);
  return change(() => insertClass(name));
}

export async function renameClass(id: string, form: ClassForm): Promise<SchoolResult> {
  await requireAdmin();
  const name = className(form);
  return change(() => updateClassName(guid.parse(id), name));
}

export async function deleteClass(id: string): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => removeClass(guid.parse(id)));
}

export async function assignTeachers(classId: string, choice: Assignment): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => saveAssignment(guid.parse(classId), assignment.parse(choice)));
}

/** Gives back the first password. Show it once, it is not kept. */
export async function addTeacher(form: { name: string; email: string }): Promise<SchoolResult<{ password: string }>> {
  await requireAdmin();
  const checked = teacherForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, password: SAMPLE_PASSWORD };
  const result = await insertTeacher(checked.data);
  refresh();
  return result;
}

export async function renameTeacher(id: string, name: string): Promise<SchoolResult> {
  await requireAdmin();
  const checked = teacherName.safeParse(name);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(async () => {
    await changeTeacher(guid.parse(id), { name: checked.data });
    return { ok: true };
  });
}

/** Off: the teacher cannot open anything, even if still logged in. Their classes and records stay. */
export async function setTeacherActive(id: string, active: boolean): Promise<SchoolResult> {
  await requireAdmin();
  return change(async () => {
    await changeTeacher(guid.parse(id), { active: z.boolean().parse(active) });
    return { ok: true };
  });
}

export async function newTeacherPassword(id: string): Promise<string> {
  await requireAdmin();
  return sampleMode ? SAMPLE_PASSWORD : resetPassword(guid.parse(id));
}
