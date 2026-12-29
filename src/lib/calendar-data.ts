import "server-only";
import { upcoming, type CalendarEvent, type EventForm, type EventKind } from "./calendar";
import type { SchoolResult } from "./school";
import { createDb } from "./supabase/server";

// Nothing here checks the login. Teachers may read, only the school may change.

const ROWS_READ = 1000;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** The newest first in the database, so old years drop out before new ones. Given back from the first day on. */
export async function readCalendar(): Promise<CalendarEvent[]> {
  const { data, error } = await createDb()
    .from("calendar_events")
    .select("id, title, kind, starts_on, ends_on, note, for_parents")
    .order("starts_on", { ascending: false })
    .limit(ROWS_READ);
  check("read the calendar", error);
  return data!.map((e) => ({ id: e.id, title: e.title, kind: e.kind as EventKind, from: e.starts_on, to: e.ends_on, note: e.note ?? "", forParents: e.for_parents })).reverse();
}

/** Adds it if id is null. */
export async function saveEvent(id: string | null, e: EventForm): Promise<SchoolResult> {
  const row = { title: e.title, kind: e.kind, starts_on: e.from, ends_on: e.to, note: e.note || null, for_parents: e.forParents };
  const table = createDb().from("calendar_events");
  const { data, error } = await (id ? table.update(row).eq("id", id) : table.insert(row)).select("id");
  check("save the calendar", error);
  return data!.length > 0 ? { ok: true } : { ok: false, error: "This was already deleted. Open the page again." };
}

export async function readEvent(id: string): Promise<EventForm | null> {
  return (await readCalendar()).find((e) => e.id === id) ?? null;
}

/** What parents see: now and next, never the days that are only for staff. */
export async function readParentEvents(today: string, count: number): Promise<CalendarEvent[]> {
  return upcoming((await readCalendar()).filter((e) => e.forParents), today, count);
}

export async function removeEvent(id: string): Promise<void> {
  const { error } = await createDb().from("calendar_events").delete().eq("id", id);
  check("delete it from the calendar", error);
}
