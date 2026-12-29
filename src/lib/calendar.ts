import { z } from "zod";
import { fullDate } from "./messages";

// The academic calendar: the kinds of days, and the rules of the form. No database here: npm run test:school

export const EVENT_KINDS = ["term", "exam", "holiday", "meeting", "event"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_LABEL: Record<EventKind, string> = { term: "Term", exam: "Exams", holiday: "Holiday", meeting: "Meeting", event: "Event" };

export type EventForm = { title: string; kind: EventKind; from: string; to: string; note: string; forParents: boolean };
export type CalendarEvent = { id: string } & EventForm;

export const eventDays = (e: Pick<CalendarEvent, "from" | "to">) => (e.from === e.to ? fullDate(e.from) : `${fullDate(e.from)} to ${fullDate(e.to)}`);

const day = (message: string) => z.iso.date(message).refine((d) => d >= "2000-01-01" && d <= "2100-12-31", message);

/** An empty last day means it is only one day. */
export const eventForm = z
  .object({
    title: z.string().trim().min(2, "Type a title, such as Winter holidays.").max(80, "Use 80 letters or fewer for the title."),
    kind: z.enum(EVENT_KINDS),
    from: day("Choose the first day."),
    to: z.string(),
    note: z.string().trim().max(300, "Use 300 letters or fewer for the note."),
    forParents: z.boolean(),
  })
  .transform((e) => ({ ...e, to: e.to || e.from }))
  .refine((e) => day("").safeParse(e.to).success, "Choose a correct last day.")
  .refine((e) => e.to >= e.from, "The last day is before the first day.");

const at = (month: string, d: number) => `${month}-${String(d).padStart(2, "0")}`;

/** "2027-01" and 1 is "2027-02". */
export function moveMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** The weeks of a month from Monday to Sunday. null: a day of another month. */
export function monthWeeks(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const empty = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells = [...Array<null>(empty).fill(null), ...Array.from({ length: days }, (_, i) => at(month, i + 1))];
  while (cells.length % 7 > 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export const eventsOn = (events: CalendarEvent[], date: string) => events.filter((e) => e.from <= date && e.to >= date);

/** What is on now or comes next, the nearest first. */
export const upcoming = (events: CalendarEvent[], today: string, count: number) =>
  events.filter((e) => e.to >= today).sort((a, b) => a.from.localeCompare(b.from) || a.title.localeCompare(b.title)).slice(0, count);

/** Why there is no school on this day: "Sunday", or the name of the holiday. Null on a school day. */
export function closedOn(events: Pick<CalendarEvent, "kind" | "title" | "from" | "to">[], date: string): string | null {
  const holiday = events.find((e) => e.kind === "holiday" && e.from <= date && e.to >= date);
  if (holiday) return holiday.title;
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0 ? "Sunday" : null;
}

/** Only these kinds are ticked for parents at first. A meeting may be for staff only. */
export const usuallyForParents = (kind: EventKind) => kind === "term" || kind === "exam" || kind === "holiday";
