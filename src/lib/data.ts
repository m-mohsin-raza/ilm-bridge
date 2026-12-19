import "server-only";
import { z } from "zod";
import { requireTeacher } from "./auth";
import { readClassPage, readStudentPage, toClassPart, toStudentPage } from "./class-data";
import { sampleMode } from "./sample-mode";
import { readScanForm, toScanForm } from "./scan-data";
import type { ClassPage, ScanForm, StudentPage } from "./types";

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

/** For the scan page: old topics to suggest, and empty rows for typing by hand. */
export async function getScanForm(): Promise<ScanForm> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleClassList, sampleQuizzes } = await import("./sample-class");
    return toScanForm(sampleClassList(), sampleQuizzes);
  }
  return readScanForm(teacher.classId);
}
