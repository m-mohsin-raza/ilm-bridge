import "server-only";
import { removeStudentPhoto } from "./student-photo";
import { createDb } from "./supabase/server";
import { storedVoices } from "./voice";

/** Says who has this roll number. Students who left do not block a number. */
export async function rollTaken(classId: string, rollNo: number): Promise<string> {
  const { data } = await createDb().from("students").select("name").eq("class_id", classId).eq("roll_no", rollNo).eq("status", "active").limit(1);
  return `Roll ${rollNo} is ${data?.[0]?.name ?? "already taken"}. Choose another number.`;
}

/**
 * Deletes a student of this class. The database also deletes the student's marks, attendance and messages,
 * and the parent's link stops working. It cannot be undone.
 */
export async function removeStudent(classId: string, id: string): Promise<void> {
  const db = createDb();
  const voices = await db.from("messages").select("audio_url").eq("student_id", id).not("audio_url", "is", null);
  if (voices.error) throw new Error(`Could not read the student's voice notes: ${voices.error.message}`);

  const { data, error } = await db.from("students").delete().eq("id", id).eq("class_id", classId).select("id, photo_path");
  if (error) throw new Error(`Could not delete the student: ${error.message}`);
  if (data.length === 0) throw new Error("There is no such student in this class.");

  await removeStudentPhoto(data[0].photo_path);
  // Only after the student is gone, so another teacher's student can never lose a file.
  for (const { audio_url } of voices.data) {
    await storedVoices().remove(audio_url as string).catch((e) => console.error(e));
  }
}
