import "server-only";
import type { Activity, Area } from "./activity";
import { sampleMode } from "./sample-mode";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Only the school may read the record.

const PAGE = 100;
const LONGEST = 500;

/** Adds one line to the record. It runs after the change is saved, so a problem here is only logged. */
export async function record(person: { id: string; name: string }, area: Area, what: string | (() => Promise<string>)): Promise<void> {
  if (sampleMode) return;
  try {
    const line = typeof what === "string" ? what : await what();
    const { error } = await createDb().from("activity").insert({ person_id: person.id, person_name: person.name, area, what: line.slice(0, LONGEST) });
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("Could not add to the activity record:", error instanceof Error ? error.message : error);
  }
}

export type ActivityFilter = { person: string | null; area: Area | null; before: string | null };

/** Newest first. older: ask again with this moment to see what came before, or null at the end. */
export async function readActivity({ person, area, before }: ActivityFilter): Promise<{ lines: Activity[]; older: string | null }> {
  let query = createDb().from("activity").select("id, at, person_name, area, what").order("at", { ascending: false }).limit(PAGE + 1);
  if (person) query = query.eq("person_id", person);
  if (area) query = query.eq("area", area);
  if (before) query = query.lt("at", before);
  const { data, error } = await query;
  if (error) throw new Error(`Could not read the activity record: ${error.message}`);
  const lines = data.slice(0, PAGE).map((a) => ({ id: a.id, at: a.at, person: a.person_name, area: a.area as Area, what: a.what }));
  return { lines, older: data.length > PAGE ? lines.at(-1)!.at : null };
}

async function find(table: "students" | "staff" | "classes" | "fees" | "calendar_events", key: string, id: string, columns: string) {
  const { data, error } = await createDb().from(table).select(columns).eq(key, id).maybeSingle();
  if (error) throw new Error(`Could not read ${table}: ${error.message}`);
  return data as unknown as Record<string, unknown> | null;
}

/** Names for the record. Ask before something is deleted. */
export const nameOf = {
  async student(id: string): Promise<string> {
    const s = await find("students", "id", id, "name, classes(name)");
    return s ? `${s.name} (${(s.classes as { name: string } | null)?.name ?? "no class"})` : "a student";
  },
  staff: async (id: string) => String((await find("staff", "user_id", id, "name"))?.name ?? "someone"),
  class: async (id: string) => String((await find("classes", "id", id, "name"))?.name ?? "a class"),
  event: async (id: string) => String((await find("calendar_events", "id", id, "title"))?.title ?? "a day"),
  async fee(id: string): Promise<string> {
    const f = await find("fees", "id", id, "title, amount, students(name)");
    return f ? `${f.title}, Rs ${Number(f.amount).toLocaleString("en-US")}, ${(f.students as { name: string } | null)?.name ?? "a student"}` : "a fee";
  },
};
