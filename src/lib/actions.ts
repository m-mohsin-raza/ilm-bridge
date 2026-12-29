"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { counted, some } from "./activity";
import { nameOf, record } from "./activity-data";
import { CLASS_COOKIE, requireClassTeacher, requireSubject, requireTeacher } from "./auth";
import { messageContext } from "./message-context";
import { approve, approveMany, editMessage, makeVoiceNote, opened, rewriteIn, sendMany, skip, talked, writeProgress } from "./message-data";
import { resetLink } from "./parent-access";
import { QUIZ_GONE, readQuiz, removeQuiz, updateQuiz } from "./quiz-data";
import { quizChanges, quizForm, type QuizForm } from "./quiz";
import { fullDate } from "./messages";
import { checkRows, scanDetails, toScanRows } from "./register";
import { sampleMode } from "./sample-mode";
import { readClassList, readRegister, saveRegister, saveStudentDay, saveStudentMark } from "./scan-data";
import { insertRequest, withdrawRequest } from "./request-data";
import { ownDetails, type OwnForm, type SchoolResult } from "./school";
import { checkPhoto, WRONG_PHOTO } from "./check-photo";
import { saveOwnProfile, savePhoto } from "./staff-profile-data";
import { checkRequest, type RequestErrors, type RequestForm } from "./student-request";
import type { Subject } from "./subjects";
import type { Attendance, Lang, Message, ScanDetails, ScanResult, ScanRow, WeeklyCheck } from "./types";
import { checkClass, saveCheckTime } from "./weekly-check";

// What the buttons call. Anyone can send a request to these functions,
// so each one checks the login first and never trusts what it is given.

const photoFile = z.file().max(4_000_000).mime(["image/jpeg", "image/png", "image/webp"]);

/** The class teacher takes attendance. Marks belong to the teacher of that subject. */
const requireAccess = (details: ScanDetails) =>
  details.kind === "attendance" ? requireClassTeacher() : requireSubject(details.subject as Subject);

/** Reads a register photo. Gives back every student in the class, ready for the teacher to check. */
export async function readPhoto(details: ScanDetails, photo: File): Promise<ScanResult> {
  const quiz = scanDetails.parse(details);
  const teacher = await requireAccess(quiz);
  const file = photoFile.safeParse(photo);
  if (!file.success) return { ok: false, reason: "unreadable" };

  if (sampleMode) {
    const { sampleClassList, sampleReading } = await import("./sample-class");
    return { ok: true, rows: toScanRows(quiz, sampleClassList(), sampleReading(quiz))! };
  }
  try {
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const rows = await readRegister(quiz, { type: file.data.type, bytes }, await readClassList(teacher.classId));
    return rows ? { ok: true, rows } : { ok: false, reason: "unreadable" };
  } catch (error) {
    console.error("Reading the photo failed:", error instanceof Error ? error.message : error);
    return { ok: false, reason: "failed" };
  }
}

/** "attendance of 29 December 2026" or "Maths quiz on Fractions, 29 December 2026" */
const aboutScan = (d: ScanDetails) => (d.kind === "attendance" ? `attendance of ${fullDate(d.date)}` : `${d.subject} quiz on ${d.topic}, ${fullDate(d.date)}`);

/** Saves the checked rows and gives back how many students were saved. Throws if it could not save. */
export async function saveRecords(details: ScanDetails, rows: ScanRow[]): Promise<number> {
  const quiz = scanDetails.parse(details);
  const teacher = await requireAccess(quiz);
  if (sampleMode) {
    const { sampleClassList } = await import("./sample-class");
    return checkRows(quiz, rows, sampleClassList()).filled.length;
  }
  const saved = await saveRegister(teacher.classId, quiz, rows);
  await record(teacher, quiz.kind, `${teacher.className}, ${aboutScan(quiz)}: saved ${counted(saved, "student")}`);
  revalidatePath("/teacher", "layout"); // so the class page shows the new numbers
  return saved;
}

async function rememberClass(classId: string) {
  (await cookies()).set(CLASS_COOKIE, classId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** Opens another class or section of this teacher. */
export async function chooseClass(classId: string): Promise<void> {
  const teacher = await requireTeacher();
  if (!teacher.classes.some((c) => c.id === classId)) throw new Error("This is not a class of this teacher.");
  await rememberClass(classId);
  revalidatePath("/teacher", "layout");
}

/** Marks of one student in one quiz, without a photo. Gives back what is wrong, or null when it is saved. */
export async function addMark(studentId: string, details: ScanDetails, obtained: number): Promise<string | null> {
  const quiz = scanDetails.parse(details);
  if (quiz.kind !== "marks") throw new Error("This needs marks.");
  const teacher = await requireAccess(quiz);
  const mark = z.number().min(0).max(quiz.total).parse(obtained);
  if (sampleMode) return null;
  const problem = await saveStudentMark(teacher.classId, z.guid().parse(studentId), quiz, mark);
  if (!problem) {
    await record(teacher, "marks", async () => `${await nameOf.student(studentId)}: ${mark} out of ${quiz.total}, ${aboutScan(quiz)}`);
    revalidatePath("/teacher", "layout");
  }
  return problem;
}

/** Attendance of one student on one day, without a photo. */
export async function addAttendance(studentId: string, date: string, status: Attendance): Promise<string | null> {
  const teacher = await requireClassTeacher();
  const day = scanDetails.parse({ kind: "attendance", date });
  const value = z.enum(["present", "absent", "leave"]).parse(status);
  if (sampleMode) return null;
  await saveStudentDay(teacher.classId, z.guid().parse(studentId), day.date, value);
  await record(teacher, "attendance", async () => `${await nameOf.student(studentId)}: ${value === "leave" ? "on leave" : value} on ${fullDate(day.date)}`);
  revalidatePath("/teacher", "layout");
  return null;
}

// ---- Saved quizzes ----

/** Corrects a quiz of the open class: topic, date, total and marks. */
export async function editQuiz(id: string, form: QuizForm): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const checked = quizForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true };
  const old = await readQuiz(teacher.classId, teacher.subjects, z.guid().parse(id));
  if (!old) return QUIZ_GONE;
  const changes = quizChanges(old, checked.data);
  if (changes.length === 0) return { ok: true };
  const result = await updateQuiz(teacher.classId, old, checked.data);
  if (result.ok) await record(teacher, "marks", `${teacher.className}, corrected ${old.subject} ${old.title} (${old.topic}): ${some(changes)}`);
  revalidatePath("/teacher", "layout");
  return result;
}

/** Deletes a quiz with all its marks. It cannot be undone, so ask first. */
export async function deleteQuiz(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (sampleMode) return { ok: true };
  const old = await readQuiz(teacher.classId, teacher.subjects, z.guid().parse(id));
  if (!old) return QUIZ_GONE;
  await removeQuiz(teacher.classId, id);
  await record(teacher, "marks", `${teacher.className}, deleted ${old.subject} ${old.title} (${old.topic}, ${fullDate(old.date)}) with ${counted(old.marked, "mark")}`);
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

// ---- The student list ----
// Teachers cannot change it. They ask the school.

/** Sends a request about a student to the school. If a box is wrong, gives back what to fix. */
export async function askForStudent(form: RequestForm): Promise<{ ok: true } | { ok: false; errors: RequestErrors; error?: string }> {
  const teacher = await requireTeacher();
  const checked = checkRequest(form);
  if (!checked.ok) return checked;
  if (sampleMode) return { ok: true };
  if (!teacher.classes.some((c) => c.id === checked.request.classId)) throw new Error("This is not a class of this teacher.");
  const result = await insertRequest(teacher, checked.request);
  if (!result.ok) return { ok: false, errors: {}, error: result.error };
  await record(teacher, "students", `Asked the school about ${checked.request.name}`);
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

export async function takeBackRequest(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (!sampleMode) await withdrawRequest(teacher.id, z.guid().parse(id));
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

// ---- The teacher's own profile ----

export async function saveProfile(form: OwnForm): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const checked = ownDetails.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (!sampleMode) {
    await saveOwnProfile(teacher.id, checked.data);
    await record(teacher, "staff", "Changed their own contact details");
  }
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

/** The box is photo, a small square JPEG. Without it, the photo is removed. */
export async function changeOwnPhoto(input: FormData): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const photo = await checkPhoto(input);
  if (photo === "wrong") return WRONG_PHOTO;
  if (!sampleMode) await savePhoto(teacher.id, photo);
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

// ---- Messages ----
// Each one throws if it could not be done. Then show "Something went wrong" and keep the page as it is.

const messageId = z.string().min(1).max(64);
const messageText = z.string().trim().min(1).max(1500);
const refreshTeacherPages = () => revalidatePath("/teacher", "layout");

/**
 * Writes a progress message for each student, as a draft in the language the parent prefers.
 * If the AI could not write some of them, only the finished ones come back.
 */
export async function writeMessages(studentIds: string[]): Promise<Message[]> {
  const context = await messageContext();
  const messages = await writeProgress(z.array(messageId).min(1).max(30).parse(studentIds), context);
  refreshTeacherPages();
  return messages;
}

/** "Check now": the same check that runs every Saturday, for the open class. */
export async function runWeeklyCheck(): Promise<WeeklyCheck> {
  const { classId } = await requireClassTeacher();
  const result = await checkClass(await messageContext());
  if (!sampleMode) await saveCheckTime(classId);
  refreshTeacherPages();
  return result;
}

/** Urdu / English: writes this message again in that language, as a draft. */
export async function changeLanguage(id: string, language: Lang): Promise<Message> {
  const context = await messageContext();
  const message = await rewriteIn(messageId.parse(id), z.enum(["ur", "en"]).parse(language), context);
  refreshTeacherPages();
  return message;
}

/** Saves the teacher's text as a draft, so it must be approved again. tip is null for an absence alert. */
export async function saveMessageEdit(id: string, summary: string, tip: string | null): Promise<Message> {
  const context = await messageContext();
  const message = await editMessage(messageId.parse(id), messageText.parse(summary), messageText.nullable().parse(tip), context);
  refreshTeacherPages();
  return message;
}

async function noteApproved(messages: Message[]) {
  if (messages.length > 0) await record(await requireTeacher(), "messages", `Approved ${counted(messages.length, "message")}: parents of ${some(messages.map((m) => m.studentName))}`);
}

/** After this the message has a waLink, and a progress message appears on the parent page. */
export async function approveMessage(id: string): Promise<Message> {
  const context = await messageContext();
  const message = await approve(messageId.parse(id), context);
  await noteApproved([message]);
  refreshTeacherPages();
  return message;
}

/** Approves many messages with one tap. Gives back the approved ones. */
export async function approveMessages(ids: string[]): Promise<Message[]> {
  const context = await messageContext();
  const messages = await approveMany(z.array(messageId).min(1).max(30).parse(ids), context);
  await noteApproved(messages);
  refreshTeacherPages();
  return messages;
}

/** Sends approved messages from the school's own WhatsApp number. Gives back each one with what happened. */
export async function sendOnWhatsApp(ids: string[]): Promise<Message[]> {
  const context = await messageContext();
  const messages = await sendMany(z.array(messageId).min(1).max(30).parse(ids), context);
  refreshTeacherPages();
  return messages;
}

/** After the teacher spoke to a parent who asked for it. */
export async function markTalked(id: string): Promise<Message> {
  const context = await messageContext();
  const message = await talked(messageId.parse(id), context);
  refreshTeacherPages();
  return message;
}

/** A new parent link for a student of this class. The old one stops working. */
export async function resetParentLink(studentId: string): Promise<void> {
  const teacher = await requireClassTeacher();
  if (sampleMode) return;
  await resetLink(z.guid().parse(studentId), teacher.classId);
  await record(teacher, "students", async () => `Made a new parent link for ${await nameOf.student(studentId)}`);
  refreshTeacherPages();
}

export async function skipMessage(id: string): Promise<void> {
  const context = await messageContext();
  await skip(messageId.parse(id), context);
  refreshTeacherPages();
}

/** Call it when the teacher taps Open WhatsApp. We cannot know if it was really sent. */
export async function markOpened(id: string): Promise<void> {
  const context = await messageContext();
  await opened(messageId.parse(id), context);
  refreshTeacherPages();
}

/** Makes the voice note after approval. Gives back the message with a voiceUrl. */
export async function makeVoice(id: string): Promise<Message> {
  const context = await messageContext();
  const message = await makeVoiceNote(messageId.parse(id), context);
  refreshTeacherPages();
  return message;
}
