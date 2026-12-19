import "server-only";
import { z } from "zod";
import { requireTeacher } from "./auth";
import { readClassPage, readStudentPage, toClassPart, toStudentPage } from "./class-data";
import { sampleMode } from "./sample-mode";
import type { ClassPage, StudentPage } from "./types";

// What the pages read. Call these in server components, inside <Suspense>.
// Functions that change something go in src/lib/actions.ts.

/** Everything on the class page, for the class of the logged-in teacher. */
export async function getClassPage(): Promise<ClassPage> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    const part = toClassPart(sampleRecords());
    // The counts from the design. The real ones come from the database.
    return { className: teacher.className, teacherName: teacher.name, ...part, messagesToReview: 7, absentToReview: 2, toWrite: [] };
  }
  return readClassPage(teacher);
}

/** One student of the logged-in teacher's class, or null if there is no such student. Then call notFound(). */
export async function getStudent(id: string): Promise<StudentPage | null> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    const record = sampleRecords().find((s) => s.id === id);
    return record ? toStudentPage(record) : null;
  }
  return z.guid().safeParse(id).success ? readStudentPage(teacher.classId, id) : null;
}
