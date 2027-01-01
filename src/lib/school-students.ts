import "server-only";
import { DAYS_READ, readStudents, STUDENT_COLUMNS, toClassPart, toStudentPage, type StudentRecord } from "./class-data";
import { showPhone } from "./messages";
import { newLink } from "./parent-link";
import { todayInPakistan } from "./register";
import type { SchoolResult } from "./school";
import { removeStudent, rollTaken } from "./student-data";
import type { Profile, SchoolStudent, StudentProfile, StudentStatus } from "./student-profile";
import { createDb } from "./supabase/server";
import { toTimetable } from "./timetable";
import type { NewStudentRow } from "./student-list";
import type { Lang, StudentPage } from "./types";

// Nothing here checks the login, so only call it after requireAdmin().

const PAGE = 1000; // Supabase gives back at most this many rows at a time
const LIST_COLUMNS = "id, name, roll_no, parent_name, parent_phone, admission_no, status, class_id, classes!inner(name)";
const PROFILE_COLUMNS = `${STUDENT_COLUMNS}, class_id, status, status_date, status_note, admission_no, admission_date, date_of_birth, address, gender, parent_relation, other_phone, blood_group, medical_note, previous_school, classes!inner(name)`;

type ListRow = Pick<StudentRecord, "id" | "name" | "roll_no" | "parent_name" | "parent_phone"> & {
  admission_no: string | null; status: StudentStatus; class_id: string; classes: { name: string };
};
type ProfileRow = StudentRecord & ListRow & {
  status_date: string | null; status_note: string | null;
  admission_date: string | null; date_of_birth: string | null; address: string | null;
  gender: string | null; parent_relation: string | null; other_phone: string | null;
  blood_group: string | null; medical_note: string | null; previous_school: string | null;
};

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** Every student of the school, also those who left. */
export async function readAllStudents(): Promise<SchoolStudent[]> {
  const rows: ListRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await createDb()
      .from("students")
      .select(LIST_COLUMNS)
      .order("id")
      .range(from, from + PAGE - 1)
      .overrideTypes<ListRow[], { merge: false }>();
    check("read the students", error);
    rows.push(...data!);
    if (data!.length < PAGE) break;
  }
  return rows
    .map((s) => ({
      id: s.id,
      name: s.name,
      rollNo: s.roll_no,
      classId: s.class_id,
      className: s.classes.name,
      parentName: s.parent_name ?? "",
      phone: showPhone(s.parent_phone),
      admissionNo: s.admission_no ?? "",
      status: s.status,
    }))
    .sort((a, b) => a.className.localeCompare(b.className, "en", { numeric: true }) || a.rollNo - b.rollNo);
}

/** One class as the class teacher sees it. Null if there is no such class. */
export async function readSchoolClass(id: string) {
  const [found, records] = await Promise.all([
    createDb().from("classes").select("name, teacher_name, room, timetable").eq("id", id).maybeSingle(),
    readStudents(id),
  ]);
  check("read the class", found.error);
  return found.data && { name: found.data.name as string, teacherName: found.data.teacher_name as string | null, room: (found.data.room as string | null) ?? "", timetable: toTimetable(found.data.timetable), ...toClassPart(records) };
}

export function toProfile(row: ProfileRow): { profile: StudentProfile; page: StudentPage } {
  return {
    page: toStudentPage(row),
    profile: {
      id: row.id,
      className: row.classes.name,
      parentToken: row.parent_token,
      status: row.status,
      statusDate: row.status_date,
      statusNote: row.status_note,
      form: {
        classId: row.class_id,
        name: row.name,
        rollNo: String(row.roll_no),
        parentName: row.parent_name ?? "",
        parentPhone: showPhone(row.parent_phone),
        language: row.preferred_language,
        admissionNo: row.admission_no ?? "",
        admissionDate: row.admission_date ?? "",
        dateOfBirth: row.date_of_birth ?? "",
        address: row.address ?? "",
        gender: row.gender ?? "",
        relation: row.parent_relation ?? "",
        otherPhone: showPhone(row.other_phone),
        bloodGroup: row.blood_group ?? "",
        medicalNote: row.medical_note ?? "",
        previousSchool: row.previous_school ?? "",
      },
    },
  };
}

/** Details, marks and attendance of one student. Null if there is no such student. */
export async function readProfile(id: string) {
  const { data, error } = await createDb()
    .from("students")
    .select(PROFILE_COLUMNS)
    .eq("id", id)
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_READ, { referencedTable: "attendance" })
    .maybeSingle()
    .overrideTypes<ProfileRow, { merge: false }>();
  check("read the student", error);
  return data && toProfile(data);
}

const DUPLICATE = "23505";
const NO_SUCH_CLASS = "23503";

/** Adds a student, or changes one. A new class moves the student with all marks, attendance and messages. */
export async function saveProfile(id: string | null, p: Profile): Promise<SchoolResult<{ id: string }>> {
  const row = {
    class_id: p.classId,
    roll_no: p.rollNo,
    name: p.name,
    parent_name: p.parentName,
    parent_phone: p.parentPhone,
    preferred_language: p.language,
    admission_no: p.admissionNo,
    admission_date: p.admissionDate,
    date_of_birth: p.dateOfBirth,
    address: p.address,
    gender: p.gender,
    parent_relation: p.relation,
    other_phone: p.otherPhone,
    blood_group: p.bloodGroup,
    medical_note: p.medicalNote,
    previous_school: p.previousSchool,
  };
  const table = () => createDb().from("students");
  // Another number may be another person, so the link of the old number stops.
  const old = id ? await table().select("parent_phone").eq("id", id).maybeSingle() : null;
  if (old) check("read the student", old.error);
  const link = old?.data && old.data.parent_phone !== p.parentPhone ? newLink() : {};
  const { data, error } = await (id ? table().update({ ...row, ...link }).eq("id", id) : table().insert(row)).select("id");
  if (error?.code === DUPLICATE) return { ok: false, error: await rollTaken(p.classId, p.rollNo) };
  if (error?.code === NO_SUCH_CLASS) return { ok: false, error: "This class no longer exists. Open the page again." };
  check("save the student", error);
  if (data!.length === 0) return { ok: false, error: "This student no longer exists." };
  return { ok: true, id: data![0].id };
}

/** Adds all of them or, if one does not fit, none. */
export async function insertStudents(classId: string, rows: NewStudentRow[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  const { error } = await createDb().from("students").insert(rows.map((r) => ({
    class_id: classId, roll_no: r.rollNo, name: r.name, parent_name: r.parentName, parent_phone: r.parentPhone, preferred_language: language,
    admission_no: r.admissionNo, date_of_birth: r.dateOfBirth, gender: r.gender, address: r.address,
  })));
  if (error?.code === DUPLICATE) return { ok: false, error: "One of these roll numbers is already used in this class. No student was added." };
  if (error?.code === NO_SUCH_CLASS) return { ok: false, error: "This class no longer exists. Open the page again." };
  check("add the students", error);
  return { ok: true, added: rows.length };
}

export async function saveStatus(id: string, status: StudentStatus, note: string | null): Promise<SchoolResult> {
  const change = status === "active"
    ? { status, status_date: null, status_note: null }
    : { status, status_date: todayInPakistan(), status_note: note };
  const { data, error } = await createDb().from("students").update(change).eq("id", id).select("id");
  if (error?.code === DUPLICATE) {
    const old = await createDb().from("students").select("class_id, roll_no").eq("id", id).single();
    return { ok: false, error: `${await rollTaken(old.data?.class_id, old.data?.roll_no)} Change it in the details first.` };
  }
  check("save the status", error);
  return data!.length > 0 ? { ok: true } : { ok: false, error: "This student no longer exists." };
}

export async function deleteForever(id: string): Promise<SchoolResult> {
  const { data, error } = await createDb().from("students").select("class_id").eq("id", id).maybeSingle();
  check("read the student", error);
  if (data) await removeStudent(data.class_id, id);
  return { ok: true };
}
