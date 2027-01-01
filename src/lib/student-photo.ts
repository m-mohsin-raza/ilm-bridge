import "server-only";
import { randomUUID } from "node:crypto";
import { createDb } from "./supabase/server";

// Photos of students are private: only a signed link that stops after an hour can open one.
// Nothing here checks the login, so check first who may see the student.

const BUCKET = "student-photos";
const SECONDS = 60 * 60;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** A link to the photo, or null. A page must still open if the photo does not. */
export async function readStudentPhoto(id: string): Promise<string | null> {
  const db = createDb();
  const { data, error } = await db.from("students").select("photo_path").eq("id", id).maybeSingle();
  check("read the photo", error);
  if (!data?.photo_path) return null;
  const link = await db.storage.from(BUCKET).createSignedUrl(data.photo_path, SECONDS);
  if (link.error) console.error("Could not open a student photo:", link.error.message);
  return link.data?.signedUrl ?? null;
}

/** Saves a new photo, or removes it if photo is null. The old file is deleted. */
export async function saveStudentPhoto(id: string, photo: File | null): Promise<void> {
  const db = createDb();
  const files = db.storage.from(BUCKET);
  const { data: old, error } = await db.from("students").select("photo_path").eq("id", id).maybeSingle();
  check("read the photo", error);
  if (!old) throw new Error("There is no such student.");
  const path = photo && `${randomUUID()}.jpg`;
  if (path) check("save the photo", (await files.upload(path, await photo.arrayBuffer(), { contentType: "image/jpeg" })).error);
  const saved = await db.from("students").update({ photo_path: path }).eq("id", id);
  if (saved.error && path) await files.remove([path]);
  check("save the photo", saved.error);
  await removeStudentPhoto(old.photo_path);
}

/** A file that stays behind never stops the work. */
export async function removeStudentPhoto(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await createDb().storage.from(BUCKET).remove([path]);
  if (error) console.error("Could not delete a student photo:", error.message);
}
