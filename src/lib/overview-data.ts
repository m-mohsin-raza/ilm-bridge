import "server-only";
import { subjectMarks } from "./calculate";
import { readStudents, results, toClassPart } from "./class-data";
import { schoolOverview, type Overview } from "./overview";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so only call it after requireAdmin().

export type SchoolNumbers = Overview & { subjects: ReturnType<typeof subjectMarks> };

/** Messages of students who study here now: waiting for the teacher, or the parent wants to talk. */
async function readWaiting(classId: string) {
  const { data, error } = await createDb()
    .from("messages")
    .select("student_id, status, reply, students!inner(class_id)")
    .eq("students.class_id", classId)
    .eq("students.status", "active")
    .or("status.eq.draft,reply.eq.talk");
  if (error) throw new Error(`Could not read the messages: ${error.message}`);
  return {
    drafts: data.filter((m) => m.status === "draft").length,
    toTalk: new Set(data.filter((m) => m.reply === "talk" && (m.status === "approved" || m.status === "sent")).map((m) => m.student_id)).size,
  };
}

export async function readOverview(): Promise<SchoolNumbers> {
  const { data, error } = await createDb().from("classes").select("id, name, teacher_name");
  if (error) throw new Error(`Could not read the classes: ${error.message}`);
  const classes = await Promise.all(
    data
      .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
      .map(async ({ id, name, teacher_name }) => {
        const [records, waiting] = await Promise.all([readStudents(id), readWaiting(id)]);
        return { id: id as string, name: name as string, teacherName: teacher_name as string | null, ...toClassPart(records), ...waiting, quizzes: records.flatMap((r) => results(r).quizzes) };
      }),
  );
  return { ...schoolOverview(classes, todayInPakistan()), subjects: subjectMarks(classes.flatMap((c) => c.quizzes)) };
}
