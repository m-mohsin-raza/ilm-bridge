import "server-only";
import type { z } from "zod";
import type { Teacher } from "./auth";
import type { Homework, homeworkForm, ParentHomework } from "./homework";
import { todayInPakistan } from "./register";
import { readClassList } from "./scan-data";
import type { Subject } from "./subjects";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Teacher functions need requireTeacher() first, parent functions parentAccess().

const SHOWN = 30;
const PARENT_DAYS = 7; // how long a parent still sees homework after its last day
type Row = { id: string; subject: Subject; task: string; due_date: string; teacher_name: string; homework_done: { student_id: string; done: boolean }[] };
const COLUMNS = "id, subject, task, due_date, teacher_name, homework_done(student_id, done)";

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** The newest homework of the open class. A class teacher sees every subject, others only their own. */
export async function readHomework(teacher: Teacher): Promise<Homework[]> {
  let query = createDb().from("homework").select(COLUMNS).eq("class_id", teacher.classId);
  if (!teacher.isClassTeacher) query = query.in("subject", teacher.subjects);
  const [students, { data, error }] = await Promise.all([
    readClassList(teacher.classId),
    query.order("due_date", { ascending: false }).limit(SHOWN).overrideTypes<Row[], { merge: false }>(),
  ]);
  check("read the homework", error);
  return data!.map((h) => {
    const done = new Map(h.homework_done.map((d) => [d.student_id, d.done]));
    return { id: h.id, subject: h.subject, task: h.task, dueDate: h.due_date, teacherName: h.teacher_name, students: students.map((s) => ({ ...s, done: done.get(s.studentId) ?? null })) };
  });
}

export async function insertHomework(teacher: Teacher, form: z.output<typeof homeworkForm>): Promise<void> {
  const { error } = await createDb().from("homework").insert({
    class_id: teacher.classId, subject: form.subject, task: form.task, due_date: form.dueDate, teacher_id: teacher.id, teacher_name: teacher.name,
  });
  check("save the homework", error);
}

/** Subject and task of homework that this teacher may change, or null. */
export async function ownHomework(teacher: Teacher, id: string): Promise<{ subject: Subject; task: string } | null> {
  const { data, error } = await createDb().from("homework").select("subject, task").eq("id", id).eq("class_id", teacher.classId).in("subject", teacher.subjects).maybeSingle();
  check("read the homework", error);
  return data as { subject: Subject; task: string } | null;
}

/** Call ownHomework() first. Students who are not in the class are left out. */
export async function saveHomeworkChecks(classId: string, homeworkId: string, checks: Record<string, boolean>): Promise<number> {
  const rows = (await readClassList(classId)).flatMap(({ studentId }) => (studentId in checks ? [{ homework_id: homeworkId, student_id: studentId, done: checks[studentId] }] : []));
  if (rows.length === 0) return 0;
  const { error } = await createDb().from("homework_done").upsert(rows, { onConflict: "homework_id,student_id" });
  check("save who did the homework", error);
  return rows.length;
}

/** Call ownHomework() first. */
export async function removeHomework(id: string): Promise<void> {
  const { error } = await createDb().from("homework").delete().eq("id", id);
  check("delete the homework", error);
}

/** Homework of one child, without anything about the other children. */
export async function readParentHomework(classId: string, studentId: string): Promise<ParentHomework[]> {
  const oldest = todayInPakistan(new Date(Date.now() - PARENT_DAYS * 86_400_000));
  const { data, error } = await createDb()
    .from("homework")
    .select(COLUMNS)
    .eq("class_id", classId)
    .eq("homework_done.student_id", studentId)
    .gte("due_date", oldest)
    .order("due_date", { ascending: false })
    .overrideTypes<Row[], { merge: false }>();
  check("read the homework", error);
  return data!.map((h) => ({ id: h.id, subject: h.subject, task: h.task, dueDate: h.due_date, done: h.homework_done.find((d) => d.student_id === studentId)?.done ?? null }));
}
