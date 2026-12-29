import "server-only";
import { randomUUID } from "node:crypto";
import { showPhone } from "./messages";
import type { OwnDetails, OwnForm } from "./school";
import { PHOTO_BUCKET } from "./staff-photo";
import { createDb } from "./supabase/server";

// A person's own details and photo. Nothing here checks the login, so call requireTeacher() or requireAdmin() first.

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** What a teacher sees about themselves. Only the parts in form can be changed by them. */
export type OwnProfile = {
  email: string; department: string; responsibilities: string; qualification: string; experience: string; joiningDate: string;
  form: OwnForm;
};

export async function readOwnProfile(id: string): Promise<OwnProfile> {
  const { data, error } = await createDb()
    .from("staff")
    .select("email, phone, department, responsibilities, qualification, experience_years, joining_date, date_of_birth, address, emergency_phone")
    .eq("user_id", id)
    .single();
  check("read the profile", error);
  return {
    email: data!.email ?? "",
    department: data!.department ?? "",
    responsibilities: data!.responsibilities ?? "",
    qualification: data!.qualification ?? "",
    experience: data!.experience_years?.toString() ?? "",
    joiningDate: data!.joining_date ?? "",
    form: {
      phone: showPhone(data!.phone),
      emergencyPhone: showPhone(data!.emergency_phone),
      dateOfBirth: data!.date_of_birth ?? "",
      address: data!.address ?? "",
    },
  };
}

export async function readEmail(id: string): Promise<string> {
  const { data, error } = await createDb().from("staff").select("email").eq("user_id", id).single();
  check("read the account", error);
  return data!.email ?? "";
}

export async function readPeople(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await createDb().from("staff").select("user_id, name");
  check("read the staff", error);
  return data!.map((s) => ({ id: s.user_id as string, name: s.name as string })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveOwnProfile(id: string, own: OwnDetails): Promise<void> {
  const { error } = await createDb()
    .from("staff")
    .update({ phone: own.phone, emergency_phone: own.emergencyPhone, date_of_birth: own.dateOfBirth, address: own.address })
    .eq("user_id", id);
  check("save the profile", error);
}

/** Saves a new photo, or removes it if photo is null. The old file is deleted. */
export async function savePhoto(id: string, photo: File | null): Promise<void> {
  const db = createDb();
  const files = db.storage.from(PHOTO_BUCKET);
  const { data: old, error } = await db.from("staff").select("photo_path").eq("user_id", id).neq("position", "office").maybeSingle();
  check("read the photo", error);
  if (!old) throw new Error("There is no such person.");

  const path = photo && `${randomUUID()}.jpg`;
  if (path) check("save the photo", (await files.upload(path, await photo.arrayBuffer(), { contentType: "image/jpeg", cacheControl: "31536000" })).error);
  const saved = await db.from("staff").update({ photo_path: path }).eq("user_id", id);
  if (saved.error && path) await files.remove([path]);
  check("save the photo", saved.error);
  await removePhotoFile(old.photo_path);
}

/** A file that stays behind does no harm, so this never stops the work. */
export async function removePhotoFile(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await createDb().storage.from(PHOTO_BUCKET).remove([path]);
  if (error) console.error("Could not delete the old photo:", error.message);
}
