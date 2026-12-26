import "server-only";
import type { Teacher } from "./auth";
import { createDb } from "./supabase/server";
import type { Subject } from "./subjects";
import { lessonsOf, toTimetable, type Lesson, type Taught, type Timetable } from "./timetable";

/** The teacher's own week, and the timetable of the open class. Call requireTeacher() first. */
export async function readTeacherWeek(teacher: Teacher): Promise<{ lessons: Lesson[]; timetable: Timetable }> {
  const db = createDb();
  const [taught, open] = await Promise.all([
    db.from("class_subjects").select("subject, classes!inner(name, timetable)").eq("teacher_id", teacher.id)
      .overrideTypes<{ subject: Subject; classes: { name: string; timetable: unknown } }[], { merge: false }>(),
    db.from("classes").select("timetable").eq("id", teacher.classId).single(),
  ]);
  const error = taught.error ?? open.error;
  if (error) throw new Error(`Could not read the timetable: ${error.message}`);
  const classes = new Map<string, Taught>();
  for (const { subject, classes: c } of taught.data!) {
    const known = classes.get(c.name) ?? { name: c.name, subjects: {}, timetable: toTimetable(c.timetable) };
    known.subjects[subject] = teacher.id;
    classes.set(c.name, known);
  }
  return { lessons: lessonsOf(teacher.id, [...classes.values()]), timetable: toTimetable(open.data!.timetable) };
}
