import "server-only";
import { results, WEEK_MS } from "./class-data";
import { classFindings, type Finding } from "./findings";
import { writeProgress, writeWithGemini, type MessageContext } from "./message-data";
import { databaseStore, type LastProgress } from "./message-store";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";
import type { WeeklyCheck } from "./types";
import { speak, storedVoices } from "./voice";

// The weekly check: finds repeated absences and falling marks, and has the AI write a draft for each parent.
// Nothing is sent. The teacher reads and approves every draft.
// Nothing here checks the login, so call it after requireClassTeacher() or with the secret of the timer.

const MOST_AT_ONCE = 30; // the rest are found by the next check

/** False if the last message to this parent already knew about it, so nobody hears the same thing twice. */
function isNew(finding: Finding, last: LastProgress | undefined): boolean {
  if (!last) return true;
  const written = todayInPakistan(new Date(last.created_at));
  return finding.date > written || (finding.date === written && !last.noticed?.split("\n").includes(finding.text));
}

export async function checkClass(context: MessageContext): Promise<WeeklyCheck> {
  const { store } = context;
  const [students, last] = await Promise.all([store.students(), store.lastProgress()]);
  const { byStudent, aboutClass } = classFindings(students.map((s) => ({ id: s.id, ...results(s) })), todayInPakistan());

  const found = students
    .map((student) => ({ student, reasons: (byStudent.get(student.id) ?? []).filter((f) => isNew(f, last.get(student.id))).map((f) => f.text) }))
    .filter(({ reasons }) => reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length)
    .slice(0, MOST_AT_ONCE);

  // Without marks the AI has no topic for the home tip.
  const toWrite = found.filter(({ student }) => student.marks.length > 0);
  let written = new Set<string>();
  if (toWrite.length > 0) {
    try {
      const noticed = new Map(toWrite.map(({ student, reasons }) => [student.id, reasons]));
      written = new Set((await writeProgress([...noticed.keys()], context, noticed)).map((m) => m.studentId));
    } catch (error) {
      console.error("The weekly check could not write:", error instanceof Error ? error.message : error);
    }
  }
  return {
    students: found.map(({ student, reasons }) => ({
      id: student.id,
      name: student.name,
      reasons,
      message: written.has(student.id) ? "written" : student.marks.length > 0 ? "failed" : "no_marks",
    })),
    aboutClass: aboutClass.map((f) => f.text),
  };
}

export async function saveCheckTime(classId: string): Promise<void> {
  const { error } = await createDb().from("classes").update({ checked_at: new Date().toISOString() }).eq("id", classId);
  if (error) throw new Error(`Could not save the time of the check: ${error.message}`);
}

/** For the timer: every class with a teacher, the longest unchecked first. Starts no new class after this moment. */
export async function checkAllClasses(until: number): Promise<{ classes: number; students: number; failed: number }> {
  const { data, error } = await createDb()
    .from("classes")
    .select("id, name, teacher_name, checked_at")
    .not("teacher_id", "is", null)
    .order("checked_at", { ascending: true, nullsFirst: true });
  if (error) throw new Error(`Could not read the classes: ${error.message}`);

  const total = { classes: 0, students: 0, failed: 0 };
  for (const { id, name, teacher_name, checked_at } of data) {
    if (Date.now() > until) break;
    // The timer may ring twice.
    if (checked_at && Date.now() - Date.parse(checked_at) < WEEK_MS / 7) continue;
    try {
      const context = { store: databaseStore(id), teacherName: teacher_name ?? "", className: name, siteUrl: "", write: writeWithGemini, voices: storedVoices(), speak };
      total.students += (await checkClass(context)).students.length;
      await saveCheckTime(id);
      total.classes += 1;
    } catch (problem) {
      total.failed += 1;
      console.error("The weekly check of a class failed:", problem instanceof Error ? problem.message : problem);
    }
  }
  return total;
}
