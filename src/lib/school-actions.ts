"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "./auth";
import { sampleMode } from "./sample-mode";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { classDetails, teacherDetails, teacherForm, type ClassDetails, type SchoolResult, type TeacherForm } from "./school";
import { changeTeacher, insertClass, insertTeacher, removeClass, removeTeacher, resetPassword, switchTeacher, updateClass } from "./school-data";
import { resetLink } from "./parent-access";
import { deleteForever, insertStudents, saveProfile, saveStatus } from "./school-students";
import { LIST_PROMPT, listSchema, MAX_STUDENTS, newStudentRow, toDraft, type StudentDraft } from "./student-list";
import { alertClass } from "./phone-alerts";
import { saveSchoolDetails, type SchoolDetails } from "./report-data";
import { insertSchoolNotice, removeSchoolNotice } from "./school-notices";
import { noticeForm, type NoticeForm } from "./share";
import type { Lang } from "./types";
import { checkProfile, type ProfileForm, type StudentStatus } from "./student-profile";

// What the buttons in the school portal call. Each one checks that the school is logged in.
// They throw if something could not be saved. In sample mode nothing is saved.

const guid = z.guid();
const SAMPLE_PASSWORD = "sample-password";
const OWN_ACCOUNT = { ok: false, error: "This is your own account. Ask the school office to do this." } as const;
const refresh = () => revalidatePath("/school", "layout");

async function change(save: () => Promise<SchoolResult | void>): Promise<SchoolResult> {
  if (sampleMode) return { ok: true };
  const result = (await save()) ?? { ok: true };
  refresh();
  return result;
}

const studentRows = z.array(newStudentRow).max(MAX_STUDENTS, `Add at most ${MAX_STUDENTS} students at a time.`);
const lang = z.enum(["ur", "en"]);

/** Everything from the "Add a class" popup. */
export async function addClass(form: ClassDetails, students: StudentDraft[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  await requireAdmin();
  const checked = classDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  const rows = studentRows.safeParse(students);
  if (!rows.success) return { ok: false, error: rows.error.issues[0].message };
  if (sampleMode) return { ok: true, added: rows.data.length };
  const result = await insertClass(checked.data, rows.data, lang.parse(language));
  refresh();
  return result;
}

export async function editClass(id: string, form: ClassDetails): Promise<SchoolResult> {
  await requireAdmin();
  const checked = classDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(() => updateClass(guid.parse(id), checked.data));
}

/** Adds many students to a class at once. */
export async function addStudents(classId: string, students: StudentDraft[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  await requireAdmin();
  const rows = studentRows.min(1, "There are no students to add.").safeParse(students);
  if (!rows.success) return { ok: false, error: rows.error.issues[0].message };
  if (sampleMode) return { ok: true, added: rows.data.length };
  const result = await insertStudents(guid.parse(classId), rows.data, lang.parse(language));
  refresh();
  return result;
}

/** Reads a PDF, a photo or the text of a Word file with AI. Nothing is saved. */
export async function readStudentList(input: FormData): Promise<SchoolResult<{ students: StudentDraft[] }>> {
  await requireAdmin();
  const file = input.get("file");
  const text = input.get("text");
  const known = file instanceof File && ["application/pdf", "image/jpeg"].includes(file.type) && file.size > 0;
  if (!known && !(typeof text === "string" && text.trim())) return { ok: false, error: "Choose an Excel, Word or PDF file, or a photo." };
  const part = known ? { inlineData: { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()).toString("base64") } } : { text: `The text of the file:\n${(text as string).slice(0, 60_000)}` };
  try {
    const read = await askGemini(listSchema, [part, { text: LIST_PROMPT }], [...FAST_MODELS, BACKUP_MODELS[0]], { timeoutMs: 40_000 });
    const students = read.students.map(toDraft).filter((s) => s.name !== "");
    return students.length > 0 ? { ok: true, students } : { ok: false, error: "We could not find any students in this file." };
  } catch (error) {
    console.error("Reading a student list failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: "The file could not be read right now. Wait a minute and try again, or use an Excel file." };
  }
}

export async function deleteClass(id: string): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => removeClass(guid.parse(id)));
}

/** Gives back the first password. Show it once, it is not kept. */
export async function addTeacher(form: TeacherForm): Promise<SchoolResult<{ password: string }>> {
  await requireAdmin();
  const checked = teacherForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, password: SAMPLE_PASSWORD };
  const result = await insertTeacher(checked.data);
  refresh();
  return result;
}

export async function editTeacher(id: string, form: TeacherForm): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = teacherDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (me.id === id && me.position !== checked.data.position) return { ok: false, error: "You cannot change your own position. Ask the school office." };
  return change(() => changeTeacher(guid.parse(id), checked.data));
}

/** Off: the teacher cannot open anything, even if still logged in. Their classes and records stay. */
export async function setTeacherActive(id: string, active: boolean): Promise<SchoolResult> {
  if ((await requireAdmin()).id === id) return OWN_ACCOUNT;
  return change(async () => {
    await switchTeacher(guid.parse(id), z.boolean().parse(active));
    return { ok: true };
  });
}

export async function newTeacherPassword(id: string): Promise<string> {
  await requireAdmin();
  return sampleMode ? SAMPLE_PASSWORD : resetPassword(guid.parse(id));
}

export async function deleteTeacher(id: string): Promise<SchoolResult> {
  if ((await requireAdmin()).id === id) return OWN_ACCOUNT;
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

/** Saves a notice for these classes and alerts the parents' phones. alerted is the number of students whose parent was alerted. */
export async function addSchoolNotice(form: NoticeForm, classIds: string[]): Promise<SchoolResult<{ alerted: number }>> {
  await requireAdmin();
  const checked = noticeForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  const ids = z.array(guid).max(500).parse(classIds);
  if (ids.length === 0) return { ok: false, error: "Choose at least one class." };
  if (sampleMode) return { ok: true, alerted: 0 };
  const classes = await insertSchoolNotice(ids, checked.data);
  if (classes.length === 0) return { ok: false, error: "These classes no longer exist. Open the page again." };
  const alerted = await Promise.all(classes.map((c) => alertClass(c.id, c.name)));
  refresh();
  return { ok: true, alerted: alerted.reduce((all, n) => all + n, 0) };
}

export async function deleteSchoolNotice(batch: string): Promise<SchoolResult> {
  await requireAdmin();
  return change(() => removeSchoolNotice(guid.parse(batch)));
}

const schoolDetails = z.object({
  name: z.string().trim().min(2, "Type the school's name.").max(100),
  address: z.string().trim().max(200),
  phone: z.string().trim().regex(/^[\d\s+()-]*$/, "Use only numbers in the phone number.").max(30),
  head: z.string().trim().max(60),
});

export async function saveDetails(form: SchoolDetails): Promise<SchoolResult> {
  await requireAdmin();
  const checked = schoolDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(() => saveSchoolDetails(checked.data));
}
