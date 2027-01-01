import { z } from "zod";
import { todayInPakistan } from "./register";

// Times when the class teacher meets parents. No database here: npm run test:school

export type MeetingForm = { date: string; from: string; to: string; minutes: string };
export type Slot = { id: string; date: string; start: string; end: string };
/** student is null while the time is free. */
export type TeacherSlot = Slot & { student: string | null };
/** mine: what this parent chose. free: what can still be chosen, without who took the others. */
export type ParentMeetings = { mine: Slot[]; free: Slot[] };

export const MINUTES = ["5", "10", "15", "20", "30"] as const;
export const MAX_SLOTS = 60;
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a correct time.");

/** Cuts the time into short meetings. A rest that is too short for one is left out. */
export const meetingForm = z
  .object({ date: z.iso.date("Choose a day.").refine((d) => d >= todayInPakistan(), "This day is over."), from: time, to: time, minutes: z.enum(MINUTES) })
  .transform(({ date, from, to, minutes }, context) => {
    const length = Number(minutes);
    const count = Math.floor((toMinutes(to) - toMinutes(from)) / length);
    if (count >= 1 && count <= MAX_SLOTS) return Array.from({ length: count }, (_, i) => ({ date, start: toTime(toMinutes(from) + i * length), end: toTime(toMinutes(from) + (i + 1) * length) }));
    context.addIssue({ code: "custom", message: count < 1 ? "The end must be later than the start." : `That is more than ${MAX_SLOTS} meetings. Choose a shorter time.` });
    return z.NEVER;
  });

/** "14:05" in Pakistan, to compare with the times above. */
export const timeInPakistan = (now = new Date()) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Karachi" }).format(now);
export const isOver = (slot: Pick<Slot, "date" | "start">, today: string, now: string) => slot.date < today || (slot.date === today && slot.start <= now);
