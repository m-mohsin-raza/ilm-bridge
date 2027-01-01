"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { counted } from "./activity";
import { record } from "./activity-data";
import { requireAdmin } from "./auth";
import { moveForm, planMoves, type MoveForm } from "./next-class";
import { saveMoves, undoMoves } from "./next-class-data";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";
import { readAllStudents } from "./school-students";

/** Moves everyone up. The server makes the list again from the students it has now. */
export async function moveToNextClass(form: MoveForm): Promise<SchoolResult> {
  const me = await requireAdmin();
  const { choices, stays, count } = moveForm.parse(form);
  if (sampleMode) return { ok: true };
  const rows = planMoves((await readAllStudents()).filter((s) => s.status === "active"), choices, stays);
  if (rows.length !== count) return { ok: false, error: "The students changed in the meantime. Open the page again and check the list." };
  const result = await saveMoves(rows);
  if (result.ok) await record(me, "students", `Moved everyone to the next class: ${counted(rows.filter((r) => r.result === "moved").length, "student")} moved, ${rows.filter((r) => r.result === "stayed").length} stayed, ${rows.filter((r) => r.result === "finished").length} finished`);
  revalidatePath("/", "layout");
  return result;
}

export async function undoLastMove(batch: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (sampleMode) return { ok: true };
  const result = await undoMoves(z.guid().parse(batch));
  if (result.ok) await record(me, "students", "Undid the last move to the next class");
  revalidatePath("/", "layout");
  return result;
}
