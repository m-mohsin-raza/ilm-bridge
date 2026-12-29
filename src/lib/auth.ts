import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { positionLabel, type Position } from "@/lib/positions";
import { sampleMode } from "@/lib/sample-mode";
import { SUBJECTS, type Subject } from "@/lib/subjects";
import { photoUrl } from "@/lib/staff-photo";
import { createAuthClient, createDb } from "@/lib/supabase/server";

export type Staff = { id: string; name: string; role: "admin" | "teacher"; active: boolean; position: Position | "office"; title: string; photo: string | null };

/** One class of a teacher. The class teacher handles students, attendance and messages. subjects are the ones they may mark. */
export type TeacherClass = { id: string; name: string; isClassTeacher: boolean; subjects: Subject[] };

/** classId, className, isClassTeacher and subjects are about the class that is open now. */
export type Teacher = {
  id: string;
  name: string;
  title: string; // "Senior teacher"
  photo: string | null; // its web address
  classId: string;
  className: string;
  isClassTeacher: boolean;
  subjects: Subject[];
  classes: TeacherClass[];
};

export const CLASS_COOKIE = "ilm_class"; // remembers which class is open
export const NO_ACCESS = "/no-access"; // for a login that is turned off or has no class yet

export const FIRST_PASSWORD = "/new-password"; // where a teacher replaces the password from the school

export async function findStaff(userId: string): Promise<Staff | null> {
  const { data, error } = await createDb().from("staff").select("name, role, active, position, department, photo_path").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Could not read the account: ${error.message}`);
  return data ? { id: userId, name: data.name, role: data.role, active: data.active, position: data.position, title: positionLabel(data.position, data.department ?? ""), photo: photoUrl(data.photo_path) } : null;
}

type ClassRow = { id: string; name: string; created_at: string };

/** Every class this teacher leads or teaches a subject in, oldest class first. */
export async function findClasses(teacherId: string): Promise<TeacherClass[]> {
  const db = createDb();
  const [own, taught] = await Promise.all([
    db.from("classes").select("id, name, created_at").eq("teacher_id", teacherId),
    db
      .from("class_subjects")
      .select("subject, classes!inner(id, name, created_at)")
      .eq("teacher_id", teacherId)
      .overrideTypes<{ subject: Subject; classes: ClassRow }[], { merge: false }>(),
  ]);
  const error = own.error ?? taught.error;
  if (error) throw new Error(`Could not read the teacher's classes: ${error.message}`);

  const rows = new Map([...(own.data as ClassRow[]), ...taught.data!.map((t) => t.classes)].map((c) => [c.id, c]));
  return [...rows.values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(({ id, name }) => ({
      id,
      name,
      isClassTeacher: own.data!.some((c) => c.id === id),
      subjects: SUBJECTS.filter((subject) => taught.data!.some((t) => t.classes.id === id && t.subject === subject)),
    }));
}

/** The logged-in person of either portal. Someone the school turned off gets no further, even if they are still logged in. */
export const requireStaff = cache(async (): Promise<Staff> => {
  const auth = await createAuthClient();
  const { data } = await auth.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");
  const staff = await findStaff(data.claims.sub);
  // Not /login: a logged-in user would be sent straight back here in a loop.
  if (!staff?.active) redirect(NO_ACCESS);
  if (data.claims.app_metadata?.first_password) redirect(FIRST_PASSWORD);
  return staff;
});

/** Only for someone who still has the password from the school. Gives back their email. */
export async function requireFirstPassword(): Promise<string> {
  if (sampleMode) return "ayesha@school.example";
  const { auth } = await createAuthClient();
  const { data } = await auth.getClaims();
  if (!data?.claims.sub) redirect("/login");
  if (!data.claims.app_metadata?.first_password || !data.claims.email) redirect("/teacher");
  return data.claims.email;
}

/**
 * The real login check. Call it first in every teacher function and action.
 * The proxy only redirects early; it does not protect the data.
 * Runs at most once per request. Use it inside <Suspense>, because it reads cookies.
 */
export const requireTeacher = cache(async (): Promise<Teacher> => {
  if (sampleMode) {
    const open = { id: "sample", name: "Class 6-A", isClassTeacher: true, subjects: [...SUBJECTS] };
    return { id: "sample", name: "Miss Ayesha", title: "Senior teacher", photo: null, classId: open.id, className: open.name, isClassTeacher: true, subjects: open.subjects, classes: [open] };
  }
  const staff = await requireStaff();
  if (staff.role === "admin") redirect("/school/overview");

  const [classes, store] = await Promise.all([findClasses(staff.id), cookies()]);
  // A class id that is not the teacher's own is ignored.
  const open = classes.find((c) => c.id === store.get(CLASS_COOKIE)?.value) ?? classes[0];
  if (!open) redirect(NO_ACCESS);
  return {
    id: staff.id,
    name: staff.name,
    title: staff.title,
    photo: staff.photo,
    classId: open.id,
    className: open.name,
    isClassTeacher: open.isClassTeacher,
    subjects: open.subjects,
    classes,
  };
});

/** For students, attendance and messages. Throws if the teacher only teaches a subject in the open class. */
export async function requireClassTeacher(): Promise<Teacher> {
  const teacher = await requireTeacher();
  if (!teacher.isClassTeacher) throw new Error("Only the class teacher can do this.");
  return teacher;
}

/** For marks. Throws if the teacher does not teach this subject in the open class. */
export async function requireSubject(subject: Subject): Promise<Teacher> {
  const teacher = await requireTeacher();
  if (!teacher.subjects.includes(subject)) throw new Error("This teacher does not teach this subject.");
  return teacher;
}

/** The school's own login. Call it first in every school function and action. */
export const requireAdmin = cache(async (): Promise<Staff> => {
  if (sampleMode) return { id: "sample-school", name: "School office", role: "admin", active: true, position: "office", title: "School office", photo: null };
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect("/teacher");
  return staff;
});
