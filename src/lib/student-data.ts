import "server-only";
import { createDb } from "./supabase/server";
import { storedVoices } from "./voice";

/**
 * Deletes a student of this class. The database also deletes the student's marks, attendance and messages,
 * and the parent's link stops working. It cannot be undone.
 */
export async function removeStudent(classId: string, id: string): Promise<void> {
  const db = createDb();
  const voices = await db.from("messages").select("audio_url").eq("student_id", id).not("audio_url", "is", null);
  if (voices.error) throw new Error(`Could not read the student's voice notes: ${voices.error.message}`);

  const { data, error } = await db.from("students").delete().eq("id", id).eq("class_id", classId).select("id");
  if (error) throw new Error(`Could not delete the student: ${error.message}`);
  if (data.length === 0) throw new Error("There is no such student in this class.");

  // Only after the student is gone, so another teacher's student can never lose a file.
  for (const { audio_url } of voices.data) {
    await storedVoices().remove(audio_url as string).catch((e) => console.error(e));
  }
}
