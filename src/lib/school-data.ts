import "server-only";
import { isAuthApiError } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";
import { SUBJECTS, type Subject } from "./subjects";
import { ABOUT_POSITION, roleOf, type Position } from "./positions";
import type { Assignment, CheckedClass, School, SchoolResult, TeacherDetails } from "./school";
import { insertStudents } from "./school-students";
import type { NewStudentRow } from "./student-list";
import { toTimetable } from "./timetable";
import type { Lang } from "./types";
import { showPhone } from "./messages";
import { photoUrl } from "./staff-photo";
import { removePhotoFile } from "./staff-profile-data";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so only call it after requireAdmin().

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

const DUPLICATE = "23505";
const STILL_USED = "23503";
const OFFICE = "office"; // the school's own login. It is not a person, so it is never listed or changed here

/** Easy to read aloud and type: no 0/O or 1/l/I. */
function newPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 12 }, () => letters[randomInt(letters.length)]).join("");
}

export async function readSchool(): Promise<School> {
  const db = createDb();
  const [classes, subjects, teachers] = await Promise.all([
    db.from("classes").select("id, name, teacher_id, room, subjects, timetable, students(count)").eq("students.status", "active"),
    db.from("class_subjects").select("class_id, subject, teacher_id"),
    db.from("staff").select("user_id, name, email, phone, active, qualification, experience_years, joining_date, date_of_birth, address, emergency_phone, position, department, responsibilities, photo_path").neq("position", OFFICE).order("name"),
  ]);
  check("read the classes", classes.error);
  check("read the subjects", subjects.error);
  check("read the teachers", teachers.error);

  return {
    classes: classes.data!
      .map((c) => ({
        id: c.id as string,
        name: c.name as string,
        students: c.students[0]?.count ?? 0,
        room: c.room ?? "",
        taught: SUBJECTS.filter((s) => (c.subjects as string[]).includes(s)),
        timetable: toTimetable(c.timetable),
        classTeacher: c.teacher_id as string | null,
        subjects: Object.fromEntries(
          SUBJECTS.map((s) => [s, subjects.data!.find((x) => x.class_id === c.id && x.subject === s)?.teacher_id ?? null]),
        ) as Record<Subject, string | null>,
      }))
      // numeric: Class 10-A comes after Class 9-A
      .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })),
    teachers: teachers.data!.map((t) => ({
      id: t.user_id,
      active: t.active,
      photo: photoUrl(t.photo_path),
      name: t.name,
      email: t.email,
      phone: showPhone(t.phone),
      position: t.position as Position,
      department: t.department ?? "",
      responsibilities: t.responsibilities ?? "",
      qualification: t.qualification ?? "",
      experience: t.experience_years?.toString() ?? "",
      joiningDate: t.joining_date ?? "",
      dateOfBirth: t.date_of_birth ?? "",
      address: t.address ?? "",
      emergencyPhone: showPhone(t.emergency_phone),
    })),
  };
}

const classColumns = ({ name, room, taught, timetable }: CheckedClass) => ({ name, room: room || null, subjects: taught, timetable });

/** A new class with its teachers and students. If a part fails, the class is taken back, so it can be tried again. */
export async function insertClass(details: CheckedClass, students: NewStudentRow[], language: Lang): Promise<SchoolResult<{ added: number }>> {
  const db = createDb();
  const { data, error } = await db.from("classes").insert(classColumns(details)).select("id").single();
  if (error?.code === DUPLICATE) return { ok: false, error: `${details.name} already exists. Choose another section.` };
  check("add the class", error);
  const id = data!.id as string;
  const undo = async () => check("take back the class", (await db.from("classes").delete().eq("id", id)).error);
  try {
    const assigned = await saveAssignment(id, details);
    const saved = assigned.ok && students.length > 0 ? await insertStudents(id, students, language) : assigned;
    if (!saved.ok) await undo();
    return saved.ok ? { ok: true, added: students.length } : saved;
  } catch (problem) {
    await undo();
    throw problem;
  }
}

export async function updateClass(id: string, details: CheckedClass): Promise<SchoolResult> {
  const { error } = await createDb().from("classes").update(classColumns(details)).eq("id", id);
  if (error?.code === DUPLICATE) return { ok: false, error: `${details.name} already exists. Choose another section.` };
  check("save the class", error);
  return saveAssignment(id, details);
}

/** Only an empty class, because deleting a class also deletes its students, marks and messages. */
export async function readClassNames(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await createDb().from("classes").select("id, name");
  check("read the classes", error);
  return data!;
}

export async function removeClass(id: string): Promise<SchoolResult> {
  const db = createDb();
  const { count, error } = await db.from("students").select("id", { count: "exact", head: true }).eq("class_id", id);
  check("count the students", error);
  if (count !== 0) return { ok: false, error: "This class still has students, or records of students who left, so it cannot be deleted." };
  const deleted = await db.from("classes").delete().eq("id", id);
  check("delete the class", deleted.error);
  return { ok: true };
}

/** Saves who leads the class and who teaches each subject. Saving again after a failure is safe. */
export async function saveAssignment(classId: string, { classTeacher, subjects }: Assignment): Promise<SchoolResult> {
  const db = createDb();
  const chosen = [...new Set([classTeacher, ...Object.values(subjects)].filter((id) => id !== null))];
  const { data: teachers, error } = await db.from("staff").select("user_id, name, position").eq("role", "teacher").in("user_id", chosen);
  check("read the teachers", error);
  if (teachers!.length !== chosen.length) return { ok: false, error: "One of these teachers no longer exists. Open the page again." };

  const leader = teachers!.find((t) => t.user_id === classTeacher);
  if (leader && !ABOUT_POSITION[leader.position as Position].canLead) return { ok: false, error: `${leader.name} is an intern, and an intern cannot be a class teacher.` };
  const name = leader?.name ?? null;
  const updated = await db.from("classes").update({ teacher_id: classTeacher, teacher_name: name }).eq("id", classId).select("id");
  check("save the class teacher", updated.error);
  if (updated.data!.length === 0) return { ok: false, error: "This class no longer exists. Open the page again." };

  const taught = SUBJECTS.flatMap((subject) => (subjects[subject] ? [{ class_id: classId, subject, teacher_id: subjects[subject] }] : []));
  if (taught.length > 0) {
    const saved = await db.from("class_subjects").upsert(taught, { onConflict: "class_id,subject" });
    if (saved.error?.code === STILL_USED) return { ok: false, error: "This class or teacher no longer exists. Open the page again." };
    check("save the subject teachers", saved.error);
  }
  const empty = SUBJECTS.filter((subject) => !subjects[subject]);
  if (empty.length > 0) {
    const removed = await db.from("class_subjects").delete().eq("class_id", classId).in("subject", empty);
    check("clear the empty subjects", removed.error);
  }
  return { ok: true };
}

const detailColumns = ({ name, phone, position, department, responsibilities, qualification, address, experience, joiningDate, dateOfBirth, emergencyPhone }: TeacherDetails) => ({
  name, phone, position, department, responsibilities, qualification, address,
  role: roleOf(position),
  experience_years: experience,
  joining_date: joiningDate,
  date_of_birth: dateOfBirth,
  emergency_phone: emergencyPhone,
});

/**
 * Makes the login and gives back its first password. It is not kept anywhere, so show it once.
 * first_password makes the teacher choose their own one at the first login.
 */
export async function insertTeacher(teacher: TeacherDetails & { email: string }): Promise<SchoolResult<{ password: string }>> {
  const db = createDb();
  const password = newPassword();
  const { data, error } = await db.auth.admin.createUser({ email: teacher.email, password, email_confirm: true, app_metadata: { first_password: true } });
  if (isAuthApiError(error) && error.code === "email_exists") return { ok: false, error: "This email already has an account." };
  check("make the login", error);

  const saved = await db.from("staff").insert({ user_id: data.user!.id, email: teacher.email, ...detailColumns(teacher) });
  if (saved.error) await db.auth.admin.deleteUser(data.user!.id); // so the same email can be tried again
  check("save the teacher", saved.error);
  return { ok: true, password };
}

async function updateTeacher(id: string, change: ReturnType<typeof detailColumns> | { active: boolean }): Promise<void> {
  const db = createDb();
  const { data, error } = await db.from("staff").update(change).eq("user_id", id).neq("position", OFFICE).select("user_id");
  check("save the teacher", error);
  if (data!.length === 0) throw new Error("There is no such teacher.");
}

export const switchTeacher = (id: string, active: boolean) => updateTeacher(id, { active });

/** A new position may open another portal, so it must fit the classes this person has now. */
export async function changeTeacher(id: string, details: TeacherDetails): Promise<SchoolResult> {
  const { portal, canLead, label } = ABOUT_POSITION[details.position];
  const work = await readWork(id);
  if (portal === "school" && work.leads + work.teaches > 0) return { ok: false, error: `A ${label.toLowerCase()} works in the school portal. Give the classes and subjects to someone else first.` };
  if (!canLead && work.leads > 0) return { ok: false, error: `An ${label.toLowerCase()} cannot be a class teacher. Give the class to someone else first.` };
  await updateTeacher(id, detailColumns(details));
  const renamed = await createDb().from("classes").update({ teacher_name: details.name }).eq("teacher_id", id);
  check("save the name on the classes", renamed.error);
  return { ok: true };
}

/** How many classes this person leads and how many subjects they teach. */
async function readWork(id: string): Promise<{ leads: number; teaches: number }> {
  const db = createDb();
  const [own, taught] = await Promise.all([
    db.from("classes").select("id").eq("teacher_id", id),
    db.from("class_subjects").select("subject").eq("teacher_id", id),
  ]);
  check("read the classes of the teacher", own.error ?? taught.error);
  return { leads: own.data!.length, teaches: taught.data!.length };
}

/** Only a teacher without a class, so a class is never left alone by accident. Marks and messages stay. */
export async function removeTeacher(id: string): Promise<SchoolResult> {
  const db = createDb();
  const [person, work] = await Promise.all([
    db.from("staff").select("user_id, photo_path").eq("user_id", id).neq("position", OFFICE).maybeSingle(),
    readWork(id),
  ]);
  check("read the teacher", person.error);
  if (!person.data) return { ok: false, error: "This teacher no longer exists." };
  if (work.leads + work.teaches > 0) return { ok: false, error: "Give this teacher's classes and subjects to someone else first." };
  const { error } = await db.auth.admin.deleteUser(id); // the database deletes the staff row with it
  check("delete the teacher", error);
  await removePhotoFile(person.data.photo_path);
  return { ok: true };
}

export async function resetPassword(id: string): Promise<string> {
  const db = createDb();
  const { data, error } = await db.from("staff").select("user_id").eq("user_id", id).neq("position", OFFICE).maybeSingle();
  check("read the teacher", error);
  if (!data) throw new Error("There is no such teacher.");
  const password = newPassword();
  const updated = await db.auth.admin.updateUserById(id, { password, app_metadata: { first_password: true } });
  check("change the password", updated.error);
  return password;
}
