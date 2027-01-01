"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { counted, some, type Area } from "./activity";
import { nameOf, record } from "./activity-data";
import { requireAdmin, type Staff } from "./auth";
import { sampleMode } from "./sample-mode";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { classDetails, className, teacherDetails, teacherForm, type ClassDetails, type SchoolResult, type TeacherForm } from "./school";
import { changeTeacher, insertClass, insertTeacher, readClassNames, removeClass, removeTeacher, resetPassword, switchTeacher, updateClass } from "./school-data";
import { resetLink } from "./parent-access";
import { deleteForever, insertStudents, saveProfile, saveStatus } from "./school-students";
import { LIST_PROMPT, listSchema, MAX_STUDENTS, newStudentRow, toDraft, type StudentDraft } from "./student-list";
import { alertClass } from "./phone-alerts";
import { saveSchoolDetails } from "./school-details-data";
import { schoolDetails, type SchoolDetails } from "./school-details";
import { eventDays, eventForm, type EventForm } from "./calendar";
import { readEvent, removeEvent, saveEvent } from "./calendar-data";
import { todayInPakistan } from "./register";
import { checkPhoto, WRONG_PHOTO } from "./check-photo";
import { ALREADY_ANSWERED, answerRequest, readRequest } from "./request-data";
import { answerAdmission, readAdmission } from "./admission-data";
import { saveStudentPhoto } from "./student-photo";
import { savePhoto } from "./staff-profile-data";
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

/** Saves something and adds a line to the activity record. what is asked before the save, while the names still exist. */
async function change(me: Staff, area: Area, what: string | (() => Promise<string>), save: () => Promise<SchoolResult | void>): Promise<SchoolResult> {
  if (sampleMode) return { ok: true };
  const line = typeof what === "string" ? what : await what();
  const result = (await save()) ?? { ok: true };
  if (result.ok) await record(me, area, line);
  refresh();
  return result;
}

const studentRows = z.array(newStudentRow).max(MAX_STUDENTS, `Add at most ${MAX_STUDENTS} students at a time.`);
const lang = z.enum(["ur", "en"]);

/** Everything from the "Add a class" popup. */
export async function addClass(form: ClassDetails, students: StudentDraft[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  const me = await requireAdmin();
  const checked = classDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  const rows = studentRows.safeParse(students);
  if (!rows.success) return { ok: false, error: rows.error.issues[0].message };
  if (sampleMode) return { ok: true, added: rows.data.length };
  const result = await insertClass(checked.data, rows.data, lang.parse(language));
  if (result.ok) await record(me, "classes", `Added ${className(checked.data)} with ${counted(result.added, "student")}`);
  refresh();
  return result;
}

export async function editClass(id: string, form: ClassDetails): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = classDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(me, "classes", async () => `Changed ${await nameOf.class(id)}`, () => updateClass(guid.parse(id), checked.data));
}

/** Adds many students to a class at once. */
export async function addStudents(classId: string, students: StudentDraft[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  const me = await requireAdmin();
  const rows = studentRows.min(1, "There are no students to add.").safeParse(students);
  if (!rows.success) return { ok: false, error: rows.error.issues[0].message };
  if (sampleMode) return { ok: true, added: rows.data.length };
  const result = await insertStudents(guid.parse(classId), rows.data, lang.parse(language));
  if (result.ok) await record(me, "students", async () => `Added ${counted(result.added, "student")} to ${await nameOf.class(classId)}: ${some(rows.data.map((s) => s.name))}`);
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
  const me = await requireAdmin();
  return change(me, "classes", async () => `Deleted ${await nameOf.class(id)}`, () => removeClass(guid.parse(id)));
}

/** Gives back the first password. Show it once, it is not kept. */
export async function addTeacher(form: TeacherForm): Promise<SchoolResult<{ password: string }>> {
  const me = await requireAdmin();
  const checked = teacherForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, password: SAMPLE_PASSWORD };
  const result = await insertTeacher(checked.data);
  if (result.ok) await record(me, "staff", `Added ${checked.data.name}`);
  refresh();
  return result;
}

export async function editTeacher(id: string, form: TeacherForm): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = teacherDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (me.id === id && me.position !== checked.data.position) return { ok: false, error: "You cannot change your own position. Ask the school office." };
  return change(me, "staff", async () => `Changed the details of ${await nameOf.staff(id)}`, () => changeTeacher(guid.parse(id), checked.data));
}

/** Off: the teacher cannot open anything, even if still logged in. Their classes and records stay. */
export async function setTeacherActive(id: string, active: boolean): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (me.id === id) return OWN_ACCOUNT;
  return change(me, "staff", async () => `Turned ${active ? "on" : "off"} the account of ${await nameOf.staff(id)}`, async () => {
    await switchTeacher(guid.parse(id), z.boolean().parse(active));
    return { ok: true };
  });
}

export async function newTeacherPassword(id: string): Promise<string> {
  const me = await requireAdmin();
  if (sampleMode) return SAMPLE_PASSWORD;
  const password = await resetPassword(guid.parse(id));
  await record(me, "staff", async () => `Made a new password for ${await nameOf.staff(id)}`);
  return password;
}

export async function deleteTeacher(id: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (me.id === id) return OWN_ACCOUNT;
  return change(me, "staff", async () => `Deleted ${await nameOf.staff(id)}`, () => removeTeacher(guid.parse(id)));
}

// ---- Students ----

/** Adds a student (id is null) or changes one. requestId: the teacher's request that this answers. admissionId: the form from the public page. */
export async function saveStudent(id: string | null, form: ProfileForm, requestId: string | null = null, admissionId: string | null = null): Promise<SchoolResult<{ id: string }>> {
  const me = await requireAdmin();
  const checked = checkProfile(form);
  if (!checked.ok) return { ok: false, error: Object.values(checked.errors)[0] ?? "Please check the form." };
  if (sampleMode) return { ok: true, id: id ?? "sample-1" };
  guid.parse(checked.student.classId);
  const request = guid.nullable().parse(requestId);
  if (request && (await readRequest(request))?.status !== "pending") return ALREADY_ANSWERED;
  const admission = guid.nullable().parse(admissionId);
  if (admission && (await readAdmission(admission))?.status !== "pending") return { ok: false, error: "This admission form was already answered. Open the page again." };
  const result = await saveProfile(guid.nullable().parse(id), checked.student);
  if (result.ok) await record(me, "students", async () => `${id ? "Changed the details of" : "Added"} ${await nameOf.student(result.id)}`);
  if (request && result.ok) await answerRequest(request, "done", "Added to the class list.");
  if (admission && result.ok) await answerAdmission(admission, "accepted", null);
  refresh();
  return result;
}

export async function changeStudentStatus(id: string, status: StudentStatus, note: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  const reason = z.string().trim().max(200).parse(note) || null;
  const text = { active: "Brought back", struck_off: "Struck off", left: "Marked as left school:" }[status];
  return change(me, "students", async () => `${text} ${await nameOf.student(id)}${reason ? `. Reason: ${reason}` : ""}`, () => saveStatus(guid.parse(id), z.enum(["active", "struck_off", "left"]).parse(status), reason));
}

/** A new parent link for any student. The old one stops working. */
export async function resetStudentLink(id: string): Promise<void> {
  const me = await requireAdmin();
  if (sampleMode) return;
  await resetLink(guid.parse(id));
  await record(me, "students", async () => `Made a new parent link for ${await nameOf.student(id)}`);
  refresh();
}

/** Deletes a student with all records. It cannot be undone, so ask first. */
export async function deleteStudentForever(id: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  return change(me, "students", async () => `Deleted ${await nameOf.student(id)} with all records`, () => deleteForever(guid.parse(id)));
}

/** Saves a notice for these classes and alerts the parents' phones. alerted is the number of students whose parent was alerted. */
export async function addSchoolNotice(form: NoticeForm, classIds: string[]): Promise<SchoolResult<{ alerted: number }>> {
  const me = await requireAdmin();
  const checked = noticeForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  const ids = z.array(guid).max(500).parse(classIds);
  if (ids.length === 0) return { ok: false, error: "Choose at least one class." };
  if (sampleMode) return { ok: true, alerted: 0 };
  const classes = await insertSchoolNotice(ids, checked.data);
  if (classes.length === 0) return { ok: false, error: "These classes no longer exist. Open the page again." };
  await record(me, "notices", `New notice for ${some(classes.map((c) => c.name))}: ${checked.data.body}`);
  const alerted = await Promise.all(classes.map((c) => alertClass(c.id, c.name)));
  refresh();
  return { ok: true, alerted: alerted.reduce((all, n) => all + n, 0) };
}

export async function deleteSchoolNotice(batch: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  return change(me, "notices", "Deleted a notice of the school", () => removeSchoolNotice(guid.parse(batch)));
}

export async function saveDetails(form: SchoolDetails): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = schoolDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  return change(me, "school", `Changed the school profile. The public page is ${checked.data.isPublic ? "on" : "off"}`, () => saveSchoolDetails(checked.data));
}

// ---- Requests from teachers ----

const answerText = z.string().trim().max(200, "Use 200 letters or fewer.");

/** done: the school changed the list itself. declined needs a reason, so the teacher knows why. */
export async function answerStudentRequest(id: string, status: "done" | "declined", text: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  const answer = answerText.safeParse(text);
  if (!answer.success) return { ok: false, error: answer.error.issues[0].message };
  const wanted = z.enum(["done", "declined"]).parse(status);
  if (wanted === "declined" && !answer.data) return { ok: false, error: "Write the reason, so the teacher knows what to do." };
  return change(me, "students", async () => `Answered the request about ${(await readRequest(guid.parse(id)))?.name ?? "a student"}: ${wanted}`, () => answerRequest(guid.parse(id), wanted, answer.data || null));
}

/** Brings back a student who was struck off or left, with all old records, and answers the request. */
export async function bringBackForRequest(id: string, studentId: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  return change(me, "students", async () => `Brought back ${await nameOf.student(guid.parse(studentId))}, asked by a teacher`, async () => {
    if ((await readRequest(guid.parse(id)))?.status !== "pending") return ALREADY_ANSWERED;
    const saved = await saveStatus(guid.parse(studentId), "active", null);
    return saved.ok ? answerRequest(id, "done", "Back in the class list, with all old records.") : saved;
  });
}

// ---- Academic calendar ----

/**
 * Adds a day or several days (id is null), or changes them.
 * If parents may see it, their phones get an alert when it is new or has another date. alerted: for how many students.
 */
export async function saveCalendarEvent(id: string | null, form: EventForm): Promise<SchoolResult<{ alerted: number }>> {
  const me = await requireAdmin();
  const checked = eventForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, alerted: 0 };
  const event = checked.data;
  const old = id ? await readEvent(guid.parse(id)) : null;
  const result = await change(me, "calendar", `${id ? "Changed" : "Added"} ${event.title}, ${eventDays(event)}${event.forParents ? ". Parents see it" : ""}`, () => saveEvent(id, event));
  if (!result.ok) return result;
  const isNews = !old?.forParents || old.from !== event.from || old.to !== event.to;
  if (!event.forParents || !isNews || event.to < todayInPakistan()) return { ok: true, alerted: 0 };
  const classes = await readClassNames();
  const alerted = await Promise.all(classes.map((c) => alertClass(c.id, c.name)));
  return { ok: true, alerted: alerted.reduce((all, n) => all + n, 0) };
}

export async function deleteCalendarEvent(id: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  return change(me, "calendar", async () => `Deleted ${await nameOf.event(id)}`, () => removeEvent(guid.parse(id)));
}

/** The box is photo, a small square JPEG. Without it, the photo is removed. */
export async function changeStaffPhoto(id: string, input: FormData): Promise<SchoolResult> {
  const me = await requireAdmin();
  const photo = await checkPhoto(input);
  if (photo === "wrong") return WRONG_PHOTO;
  return change(me, "staff", async () => `${photo ? "Changed" : "Removed"} the photo of ${await nameOf.staff(id)}`, () => savePhoto(guid.parse(id), photo));
}

export async function changeStudentPhoto(id: string, input: FormData): Promise<SchoolResult> {
  const me = await requireAdmin();
  const photo = await checkPhoto(input);
  if (photo === "wrong") return WRONG_PHOTO;
  return change(me, "students", async () => `${photo ? "Changed" : "Removed"} the photo of ${await nameOf.student(id)}`, () => saveStudentPhoto(guid.parse(id), photo));
}
