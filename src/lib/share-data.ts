import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import type { Teacher } from "./auth";
import { WEEK_MS } from "./class-data";
import { todayInPakistan } from "./register";
import { readScanForm } from "./scan-data";
import type { NewNote, Notice, NoticeKind, SharePage, StudyNote } from "./share";
import type { Subject } from "./subjects";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Teacher functions need requireTeacher() first, parent functions parentAccess().

const BUCKET = "study-notes";
const LINK_SECONDS = 24 * 60 * 60;
const ENDINGS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type NoticeRow = { id: string; kind: NoticeKind; body: string; due_date: string | null; created_at: string; from_school: boolean };
type NoteRow = { id: string; subject: Subject; topic: string; title: string; url: string | null; file_path: string | null };

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** Newest first: until the due date, or for a week without one. */
export async function readNotices(classId: string): Promise<Notice[]> {
  const { data, error } = await createDb()
    .from("notices")
    .select("id, kind, body, due_date, created_at, from_school")
    .eq("class_id", classId)
    .or(`due_date.gte.${todayInPakistan()},and(due_date.is.null,created_at.gte.${new Date(Date.now() - WEEK_MS).toISOString()})`)
    .order("created_at", { ascending: false })
    .overrideTypes<NoticeRow[], { merge: false }>();
  check("read the notices", error);
  return data!.map((n) => ({ id: n.id, kind: n.kind, body: n.body, dueDate: n.due_date, date: todayInPakistan(new Date(n.created_at)), fromSchool: n.from_school }));
}

export async function readNotes(classId: string): Promise<StudyNote[]> {
  const db = createDb();
  const { data, error } = await db
    .from("study_notes")
    .select("id, subject, topic, title, url, file_path")
    .eq("class_id", classId)
    .order("created_at", { ascending: false })
    .overrideTypes<NoteRow[], { merge: false }>();
  check("read the notes", error);
  const paths = data!.flatMap((n) => n.file_path ?? []);
  const signed = paths.length > 0 ? await db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS) : null;
  if (signed?.error) console.error("Could not link the notes:", signed.error.message);
  const links = new Map((signed?.data ?? []).map((f) => [f.path, f.signedUrl]));
  // A file that is gone is left out, so nobody taps a dead link.
  return data!.flatMap(({ id, subject, topic, title, url, file_path }) => {
    const href = url ?? links.get(file_path);
    return href ? [{ id, subject, topic, title, href, isFile: file_path !== null }] : [];
  });
}

export async function readSharePage(teacher: Teacher): Promise<SharePage> {
  const [notices, notes, form, found] = await Promise.all([
    teacher.isClassTeacher ? readNotices(teacher.classId) : [],
    readNotes(teacher.classId),
    readScanForm(teacher),
    createDb().from("classes").select("notes_token").eq("id", teacher.classId).single(),
  ]);
  check("read the class", found.error);
  const token = found.data!.notes_token as string | null;
  return {
    className: teacher.className,
    isClassTeacher: teacher.isClassTeacher,
    subjects: teacher.subjects,
    topics: form.topics,
    notices,
    notes,
    notesPath: token && `/n/${token}`,
  };
}

export async function insertNotice(classId: string, notice: { kind: NoticeKind; body: string; dueDate: string | null }): Promise<void> {
  const { error } = await createDb().from("notices").insert({ class_id: classId, kind: notice.kind, body: notice.body, due_date: notice.dueDate });
  check("save the notice", error);
}

/** Not a notice of the school office. Only the school deletes those. */
export async function removeNotice(classId: string, id: string): Promise<void> {
  const { error } = await createDb().from("notices").delete().eq("id", id).eq("class_id", classId).eq("from_school", false);
  check("delete the notice", error);
}

export async function insertNote(classId: string, note: NewNote): Promise<void> {
  const db = createDb();
  const files = db.storage.from(BUCKET);
  const path = note.file && `${classId}/${randomUUID()}.${ENDINGS[note.file.type]}`;
  if (path) check("save the file", (await files.upload(path, await note.file!.arrayBuffer(), { contentType: note.file!.type })).error);
  const { error } = await db.from("study_notes").insert({ class_id: classId, subject: note.subject, topic: note.topic, title: note.title, url: note.url, file_path: path });
  if (error && path) await files.remove([path]);
  check("save the note", error);
}

/** Only notes of these subjects, so one teacher cannot delete the notes of another. */
export async function removeNote(classId: string, id: string, subjects: Subject[]): Promise<void> {
  const db = createDb();
  const { data, error } = await db.from("study_notes").delete().eq("id", id).eq("class_id", classId).in("subject", subjects).select("file_path");
  check("delete the note", error);
  const paths = data!.flatMap((n) => (n.file_path as string | null) ?? []);
  if (paths.length > 0) check("delete the file", (await db.storage.from(BUCKET).remove(paths)).error);
}

export async function newNotesLink(classId: string): Promise<void> {
  const { error } = await createDb().from("classes").update({ notes_token: randomBytes(12).toString("hex") }).eq("id", classId);
  check("make a new link", error);
}

/** For the tuition teacher's link: the notes of one class, and nothing about the students. */
export async function readNotesLink(token: string): Promise<{ className: string; notes: StudyNote[] } | null> {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  const { data, error } = await createDb().from("classes").select("id, name").eq("notes_token", token).maybeSingle();
  check("read the class", error);
  return data && { className: data.name, notes: await readNotes(data.id) };
}
