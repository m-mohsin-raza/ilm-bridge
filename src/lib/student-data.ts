import "server-only";
import type { AddStudentResult, NewStudent } from "./new-student";
import type { Teacher } from "./auth";
import { createDb } from "./supabase/server";
import { storedVoices } from "./voice";

/** Makes a new class or section for this teacher. If the teacher already has it, gives back that one. */
export async function openSection(teacher: Teacher, name: string): Promise<string> {
  const existing = teacher.classes.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing.id;
  const { data, error } = await createDb()
    .from("classes")
    .insert({ name, teacher_name: teacher.name, teacher_id: teacher.id })
    .select("id")
    .single();
  if (error) throw new Error(`Could not add the class: ${error.message}`);
  return data.id;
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
  if (error?.code === "23505") return { ok: false, errors: { rollNo: `Roll ${student.rollNo} is already taken. Choose another number.` } };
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
