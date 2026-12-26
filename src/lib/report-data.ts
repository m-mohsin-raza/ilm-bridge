import "server-only";
import { countDays, monthEnds, monthTable, reportResults } from "./report";
import { createDb } from "./supabase/server";
import type { Attendance } from "./types";

// Nothing here checks the login, so only call it after requireAdmin().

export type SchoolDetails = { name: string; address: string; phone: string; head: string };
export const NO_DETAILS: SchoolDetails = { name: "", address: "", phone: "", head: "" };

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

export async function readSchoolDetails(): Promise<SchoolDetails> {
  const { data, error } = await createDb().from("school_details").select("name, address, phone, head").maybeSingle();
  check("read the school details", error);
  return data ? { name: data.name, address: data.address ?? "", phone: data.phone ?? "", head: data.head ?? "" } : NO_DETAILS;
}

export async function saveSchoolDetails({ name, address, phone, head }: SchoolDetails): Promise<void> {
  const { error } = await createDb().from("school_details").upsert({ id: true, name, address: address || null, phone: phone || null, head: head || null });
  check("save the school details", error);
}

type ReportRow = {
  name: string; roll_no: number; parent_name: string | null; admission_no: string | null; date_of_birth: string | null;
  classes: { name: string; teacher_name: string | null };
  attendance: { date: string; status: Attendance }[];
  marks: { obtained: number; assessments: { subject: string; total_marks: number; date: string } }[];
};

/** Marks and attendance of one student between two days. Null if there is no such student. */
export async function readReport(id: string, from: string, to: string) {
  const [found, school] = await Promise.all([
    createDb()
      .from("students")
      .select("name, roll_no, parent_name, admission_no, date_of_birth, classes!inner(name, teacher_name), attendance(date, status), marks(obtained, assessments!inner(subject, total_marks, date))")
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<ReportRow, { merge: false }>(),
    readSchoolDetails(),
  ]);
  check("read the report", found.error);
  const s = found.data;
  if (!s) return null;
  const inside = (date: string) => date >= from && date <= to;
  return {
    school,
    student: { name: s.name, rollNo: s.roll_no, parentName: s.parent_name ?? "", admissionNo: s.admission_no ?? "", dateOfBirth: s.date_of_birth ?? "", className: s.classes.name, teacherName: s.classes.teacher_name ?? "" },
    results: reportResults(s.marks.filter((m) => inside(m.assessments.date)).map((m) => ({ subject: m.assessments.subject, obtained: Number(m.obtained), total: Number(m.assessments.total_marks) }))),
    attendance: countDays(s.attendance.filter((a) => inside(a.date))),
  };
}
export type Report = NonNullable<Awaited<ReturnType<typeof readReport>>>;

/** The attendance of one class in one month. Null if there is no such class. */
export async function readMonth(classId: string, month: string) {
  const { from, to } = monthEnds(month);
  const db = createDb();
  const [found, students] = await Promise.all([
    db.from("classes").select("name").eq("id", classId).maybeSingle(),
    db
      .from("students")
      .select("id, roll_no, name, attendance(date, status)")
      .eq("class_id", classId)
      .eq("status", "active")
      .gte("attendance.date", from)
      .lte("attendance.date", to)
      .order("roll_no")
      .overrideTypes<{ id: string; roll_no: number; name: string; attendance: { date: string; status: Attendance }[] }[], { merge: false }>(),
  ]);
  check("read the attendance", found.error ?? students.error);
  return found.data && {
    className: found.data.name as string,
    ...monthTable(students.data!.map((s) => ({ id: s.id, rollNo: s.roll_no, name: s.name, days: s.attendance })), month),
  };
}
export type MonthPage = NonNullable<Awaited<ReturnType<typeof readMonth>>>;
