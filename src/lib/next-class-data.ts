import "server-only";
import type { MoveRow } from "./next-class";
import { todayInPakistan } from "./register";
import type { SchoolResult } from "./school";
import { createDb } from "./supabase/server";

// Nothing here checks the login, so only call it after requireAdmin().

export type LastMove = { batch: string; at: string; students: number };
const CHANGED = { ok: false, error: "The students changed in the meantime. Open the page again and check the list." } as const;
const DUPLICATE = "23505";

export async function readLastMove(): Promise<LastMove | null> {
  const db = createDb();
  const last = await db.from("class_moves").select("batch, moved_at").order("moved_at", { ascending: false }).limit(1).maybeSingle();
  if (last.error) throw new Error(`Could not read the last move: ${last.error.message}`);
  if (!last.data) return null;
  const { count, error } = await db.from("class_moves").select("id", { count: "exact", head: true }).eq("batch", last.data.batch);
  if (error) throw new Error(`Could not count the last move: ${error.message}`);
  return { batch: last.data.batch, at: last.data.moved_at, students: count ?? 0 };
}

/** Everyone at once or nobody. */
export async function saveMoves(rows: MoveRow[]): Promise<SchoolResult> {
  const { error } = await createDb().rpc("move_students", { p_batch: crypto.randomUUID(), p_day: todayInPakistan(), p_rows: rows });
  if (error?.message.includes("changed") || error?.code === DUPLICATE) return CHANGED;
  if (error) throw new Error(`Could not move the students: ${error.message}`);
  return { ok: true };
}

export async function undoMoves(batch: string): Promise<SchoolResult> {
  const { error } = await createDb().rpc("undo_move", { p_batch: batch });
  if (error?.message.includes("class_gone")) return { ok: false, error: "One of the old classes was deleted, so this cannot be undone." };
  if (error?.code === DUPLICATE) return { ok: false, error: "A new student now has one of the old roll numbers. Change that roll number first." };
  if (error?.message.includes("changed")) return CHANGED;
  if (error) throw new Error(`Could not undo the move: ${error.message}`);
  return { ok: true };
}
