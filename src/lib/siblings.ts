import "server-only";
import { createDb } from "./supabase/server";

const MOST_SIBLINGS = 7;

/** Other children with the same parent number. Nobody if so many share it that it cannot be one family. */
export async function readSiblingIds(studentId: string): Promise<{ id: string; token: string }[]> {
  const db = createDb();
  const own = await db.from("students").select("parent_phone").eq("id", studentId).maybeSingle();
  if (own.error) throw new Error(`Could not read the student: ${own.error.message}`);
  if (!own.data?.parent_phone) return [];
  const { data, error } = await db.from("students").select("id, parent_token").eq("parent_phone", own.data.parent_phone).eq("status", "active").neq("id", studentId).limit(MOST_SIBLINGS + 1);
  if (error) throw new Error(`Could not read the brothers and sisters: ${error.message}`);
  return data.length > MOST_SIBLINGS ? [] : data.map((s) => ({ id: s.id, token: s.parent_token }));
}
