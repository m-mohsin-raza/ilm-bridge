import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sampleMode } from "@/lib/sample-mode";
import { createAuthClient, createDb } from "@/lib/supabase/server";

/** classId and className are the class that is open now. classes are all classes and sections of this teacher. */
export type Teacher = { id: string; name: string; classId: string; className: string; classes: { id: string; name: string }[] };

export const CLASS_COOKIE = "ilm_class"; // remembers which class is open

/** The teacher with the open class, or null if no class is linked. A class id that is not the teacher's own is ignored. */
export async function findTeacher(userId: string, openClassId?: string): Promise<Teacher | null> {
  const { data, error } = await createDb()
    .from("classes")
    .select("id, name, teacher_name")
    .eq("teacher_id", userId)
    .order("created_at");
  if (error) throw new Error(`Could not read the teacher's class: ${error.message}`);
  const open = data.find((c) => c.id === openClassId) ?? data[0];
  if (!open) return null;
  return {
    id: userId,
    name: open.teacher_name ?? "Teacher",
    classId: open.id,
    className: open.name,
    classes: data.map((c) => ({ id: c.id, name: c.name })),
  };
}

/**
 * The real login check. Call it first in every teacher function and action.
 * The proxy only redirects early; it does not protect the data.
 * Runs at most once per request. Use it inside <Suspense>, because it reads cookies.
 */
export const requireTeacher = cache(async (): Promise<Teacher> => {
  if (sampleMode) return { id: "sample", name: "Miss Ayesha", classId: "sample", className: "Class 6-A", classes: [{ id: "sample", name: "Class 6-A" }] };

  const auth = await createAuthClient();
  const { data } = await auth.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");

  const teacher = await findTeacher(data.claims.sub, (await cookies()).get(CLASS_COOKIE)?.value);
  // Not a redirect: a logged-in user would be sent straight back here in a loop.
  if (!teacher) throw new Error("No class is linked to this teacher account.");
  return teacher;
});
