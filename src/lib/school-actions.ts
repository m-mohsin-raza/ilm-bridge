"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "./auth";
import { sampleMode } from "./sample-mode";
import { assignment, className, teacherDetails, teacherForm, type Assignment, type ClassForm, type SchoolResult, type TeacherForm } from "./school";
import { changeTeacher, insertClass, insertTeacher, removeClass, removeTeacher, resetPassword, saveAssignment, updateClassName } from "./school-data";
import { resetLink } from "./parent-access";
import { deleteForever, saveProfile, saveStatus } from "./school-students";
import { checkProfile, type ProfileForm, type StudentStatus } from "./student-profile";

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
export async function addTeacher(form: TeacherForm & { email: string }): Promise<SchoolResult<{ password: string }>> {
  await requireAdmin();
  const checked = teacherForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, password: SAMPLE_PASSWORD };
  const result = await insertTeacher(checked.data);
  refresh();
  return result;
}

export async function editTeacher(id: string, form: TeacherForm): Promise<SchoolResult> {
  await requireAdmin();
  const checked = teacherDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(async () => {
    await changeTeacher(guid.parse(id), checked.data);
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

export async function deleteTeacher(id: string): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => removeTeacher(guid.parse(id)));
}

// ---- Students ----

/** Adds a student (id is null) or changes one. */
export async function saveStudent(id: string | null, form: ProfileForm): Promise<SchoolResult<{ id: string }>> {
  await requireAdmin();
  const checked = checkProfile(form);
  if (!checked.ok) return { ok: false, error: Object.values(checked.errors)[0] ?? "Please check the form." };
  if (sampleMode) return { ok: true, id: id ?? "sample-1" };
  guid.parse(checked.student.classId);
  const result = await saveProfile(guid.nullable().parse(id), checked.student);
  refresh();
  return result;
}

export async function changeStudentStatus(id: string, status: StudentStatus, note: string): Promise<SchoolResult> {
  await requireAdmin();
  const reason = z.string().trim().max(200).parse(note) || null;
  return change(() => saveStatus(guid.parse(id), z.enum(["active", "struck_off", "left"]).parse(status), reason));
}

/** A new parent link for any student. The old one stops working. */
export async function resetStudentLink(id: string): Promise<void> {
  await requireAdmin();
  if (sampleMode) return;
  await resetLink(guid.parse(id));
  refresh();
}

/** Deletes a student with all records. It cannot be undone, so ask first. */
export async function deleteStudentForever(id: string): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => deleteForever(guid.parse(id)));
}
