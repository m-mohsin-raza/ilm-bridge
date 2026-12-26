import "server-only";
import type { AddStudentResult, NewStudent } from "./new-student";
import { createDb } from "./supabase/server";
import { storedVoices } from "./voice";

/** Says who has this roll number. A student who was struck off keeps it, so the teacher may not see them. */
export async function rollTaken(classId: string, rollNo: number): Promise<string> {
  const { data } = await createDb().from("students").select("name, status").eq("class_id", classId).eq("roll_no", rollNo).maybeSingle();
  const left = data && data.status !== "active" ? ", who is no longer in the class" : "";
  return `Roll ${rollNo} is ${data?.name ?? "already taken"}${left}. Choose another number.`;
}

/** Adds a student to this class. The database makes the parent's private link. */
export async function insertStudent(classId: string, student: NewStudent): Promise<AddStudentResult> {
  const { data, error } = await createDb()
    .from("students")
    .insert({
      class_id: classId,
      roll_no: student.rollNo,
      name: student.name,
      parent_name: student.parentName,
      parent_phone: student.parentPhone,
      preferred_language: student.language,
    })
    .select("id")
    .single();
  // 23505: the database allows each roll number only once in a class.
  if (error?.code === "23505") return { ok: false, errors: { rollNo: await rollTaken(classId, student.rollNo) } };
  if (error) throw new Error(`Could not add the student: ${error.message}`);
  return { ok: true, id: data.id };
}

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
