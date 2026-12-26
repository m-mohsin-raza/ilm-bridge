import "server-only";
import { randomUUID } from "node:crypto";
import { todayInPakistan } from "./register";
import type { NoticeKind, SchoolNotice } from "./share";
import { createDb } from "./supabase/server";

// Notices from the school office. Nothing here checks the login, so only call it after requireAdmin().

const ROWS_READ = 500;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** Newest first. The rows of one notice for many classes become one. */
export async function readSchoolNotices(): Promise<SchoolNotice[]> {
  const { data, error } = await createDb()
    .from("notices")
    .select("batch, kind, body, due_date, created_at, classes!inner(name)")
    .eq("from_school", true)
    .order("created_at", { ascending: false })
    .limit(ROWS_READ)
    .overrideTypes<{ batch: string; kind: NoticeKind; body: string; due_date: string | null; created_at: string; classes: { name: string } }[], { merge: false }>();
  check("read the notices", error);
  const notices = new Map<string, SchoolNotice>();
  for (const row of data!) {
    const notice = notices.get(row.batch);
    if (notice) notice.classes.push(row.classes.name);
    else notices.set(row.batch, { batch: row.batch, kind: row.kind, body: row.body, dueDate: row.due_date, date: todayInPakistan(new Date(row.created_at)), classes: [row.classes.name] });
  }
  return [...notices.values()].map((n) => ({ ...n, classes: n.classes.sort((a, b) => a.localeCompare(b, "en", { numeric: true })) }));
}

/** Saves it for these classes and gives back the ones that exist. */
export async function insertSchoolNotice(classIds: string[], notice: { kind: NoticeKind; body: string; dueDate: string | null }): Promise<{ id: string; name: string }[]> {
  const db = createDb();
  const { data: classes, error } = await db.from("classes").select("id, name").in("id", classIds);
  check("read the classes", error);
  if (classes!.length === 0) return [];
  const batch = randomUUID();
  const saved = await db.from("notices").insert(classes!.map((c) => ({ class_id: c.id, kind: notice.kind, body: notice.body, due_date: notice.dueDate, from_school: true, batch })));
  check("save the notice", saved.error);
  return classes!;
}

export async function removeSchoolNotice(batch: string): Promise<void> {
  const { error } = await createDb().from("notices").delete().eq("batch", batch).eq("from_school", true);
  check("delete the notice", error);
}
