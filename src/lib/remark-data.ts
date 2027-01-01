import "server-only";
import { todayInPakistan } from "./register";
import { YEAR, type Remark } from "./remarks";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so check first that the student belongs to this teacher, school or parent.

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** Remarks about one exam or the year, by student id. */
export async function readRemarks(studentIds: string[], about: string): Promise<Map<string, Remark>> {
  if (studentIds.length === 0) return new Map();
  const { data, error } = await createDb().from("remarks").select("student_id, body, teacher_name, written_on").eq("about", about).in("student_id", studentIds);
  check("read the remarks", error);
  return new Map(data!.map((r) => [r.student_id as string, { body: r.body, teacherName: r.teacher_name, date: r.written_on }]));
}

/** An empty body takes the remark off. */
export async function saveRemark(studentId: string, about: string, body: string, teacherName: string): Promise<void> {
  const db = createDb();
  const { error } = body === ""
    ? await db.from("remarks").delete().eq("student_id", studentId).eq("about", about)
    : await db.from("remarks").upsert(
        { student_id: studentId, about, exam_id: about === YEAR ? null : about, body, teacher_name: teacherName, written_on: todayInPakistan() },
        { onConflict: "student_id,about" },
      );
  check("save the remark", error);
}
