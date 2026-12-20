import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sampleMode } from "@/lib/sample-mode";
import { createAuthClient, createDb } from "@/lib/supabase/server";

export type Teacher = { id: string; name: string; classId: string; className: string };

/** The class that belongs to a teacher account, or null if none is linked. */
export async function findTeacher(userId: string): Promise<Teacher | null> {
  const { data, error } = await createDb()
    .from("classes")
    .select("id, name, teacher_name")
    .eq("teacher_id", userId)
    .order("created_at")
    .limit(1)
    .abortSignal(AbortSignal.timeout(10_000))
    .maybeSingle();
  if (error) throw new Error(`Could not read the teacher's class: ${error.message}`);
  if (!data) return null;
  return { id: userId, name: data.teacher_name ?? "Teacher", classId: data.id, className: data.name };
}

/**
 * The real login check. Call it first in every teacher function and action.
 * The proxy only redirects early; it does not protect the data.
 * Runs at most once per request. Use it inside <Suspense>, because it reads cookies.
 */
export const requireTeacher = cache(async (): Promise<Teacher> => {
  if (sampleMode) return { id: "sample", name: "Miss Ayesha", classId: "sample", className: "Class 6-A" };

  const auth = await createAuthClient();
  const { data } = await auth.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");

  const teacher = await findTeacher(data.claims.sub);
  // Not a redirect: a logged-in user would be sent straight back here in a loop.
  if (!teacher) throw new Error("No class is linked to this teacher account.");
  return teacher;
});
