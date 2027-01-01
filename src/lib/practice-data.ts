import "server-only";
import type { z } from "zod";
import type { Teacher } from "./auth";
import { askGemini, BACKUP_MODELS, FAST_MODELS } from "./gemini";
import { practicePrompt, practiceSchema, type PracticeQuestion, type PracticeSet, type practiceTopic } from "./practice";
import { todayInPakistan } from "./register";
import type { Subject } from "./subjects";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Teacher functions need requireTeacher() first, parent functions parentAccess().

const SHOWN = 30;
type Row = { id: string; subject: Subject; topic: string; questions: PracticeQuestion[]; status: PracticeSet["status"]; teacher_name: string; created_at: string };
const COLUMNS = "id, subject, topic, questions, status, teacher_name, created_at";

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const toSet = (r: Row): PracticeSet => ({ id: r.id, subject: r.subject, topic: r.topic, questions: r.questions, status: r.status, teacherName: r.teacher_name, date: todayInPakistan(new Date(r.created_at)) });

/** Writes the questions and saves them as a draft. Throws if the AI did not answer. */
export async function writePractice(teacher: Teacher, topic: z.output<typeof practiceTopic>): Promise<void> {
  const { questions } = await askGemini(practiceSchema, [{ text: practicePrompt(teacher.className, topic) }], [...FAST_MODELS, ...BACKUP_MODELS]);
  const { error } = await createDb().from("practice_sets").insert({ class_id: teacher.classId, ...topic, questions, teacher_name: teacher.name });
  check("save the questions", error);
}

/** The newest sets of the teacher's own subjects in the open class. */
export async function readPractice(teacher: Teacher): Promise<PracticeSet[]> {
  const { data, error } = await createDb().from("practice_sets").select(COLUMNS).eq("class_id", teacher.classId).in("subject", teacher.subjects)
    .order("created_at", { ascending: false }).limit(SHOWN).overrideTypes<Row[], { merge: false }>();
  check("read the practice questions", error);
  return data!.map(toSet);
}

/** Only approved sets. */
export async function readParentPractice(classId: string): Promise<PracticeSet[]> {
  const { data, error } = await createDb().from("practice_sets").select(COLUMNS).eq("class_id", classId).eq("status", "approved")
    .order("created_at", { ascending: false }).limit(SHOWN).overrideTypes<Row[], { merge: false }>();
  check("read the practice questions", error);
  return data!.map(toSet);
}

/** Saves what the teacher checked and shows it to parents. False if there is no such set of this teacher. */
export async function approvePracticeSet(teacher: Teacher, id: string, questions: PracticeQuestion[]): Promise<boolean> {
  const { data, error } = await createDb().from("practice_sets").update({ questions, status: "approved", teacher_name: teacher.name })
    .eq("id", id).eq("class_id", teacher.classId).in("subject", teacher.subjects).select("id");
  check("save the questions", error);
  return data!.length > 0;
}

export async function removePractice(teacher: Teacher, id: string): Promise<void> {
  const { error } = await createDb().from("practice_sets").delete().eq("id", id).eq("class_id", teacher.classId).in("subject", teacher.subjects);
  check("delete the questions", error);
}
