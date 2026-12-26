import { z } from "zod";
import { SUBJECTS, type Subject } from "./subjects";

// The weekly timetable of a class. No database here, so it is easy to test: npm run test:school

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const DAYS_URDU = ["پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"];
export const MAX_PERIODS = 10;

/** subjects has one place for each day. In a break nobody teaches. */
export type Period = { start: string; end: string; isBreak: boolean; subjects: (Subject | null)[] };
export type Timetable = Period[];

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose the start and end time of every period.");

export const timetableForm = z
  .array(z.object({ start: time, end: time, isBreak: z.boolean(), subjects: z.array(z.enum(SUBJECTS).nullable()).length(DAYS.length) }))
  .max(MAX_PERIODS)
  .superRefine((periods, context) => {
    periods.forEach((p, i) => {
      if (p.start >= p.end) context.addIssue({ code: "custom", message: `Period ${i + 1} must end after it starts.` });
      else if (i > 0 && p.start < periods[i - 1].end) context.addIssue({ code: "custom", message: `Period ${i + 1} starts before the one above it ends.` });
    });
  });

/** From the database. An unreadable one is shown as empty, so the page still opens. */
export function toTimetable(saved: unknown): Timetable {
  const read = timetableForm.safeParse(saved);
  return read.success ? read.data : [];
}

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutes = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
export const emptyPeriod = (start: string, length = 40): Period => ({
  start, end: clock(Math.min(minutes(start) + length, 23 * 60 + 59)), isBreak: false, subjects: DAYS.map(() => null),
});

/** A usual day to start from: 8 o'clock, 40 minutes each, a break after the fourth. */
export function usualDay(): Timetable {
  const day: Timetable = [];
  for (let i = 0; i < 8; i++) {
    const period = emptyPeriod(day.at(-1)?.end ?? "08:00", i === 4 ? 30 : 40);
    day.push({ ...period, isBreak: i === 4 });
  }
  return day;
}

/** "14:05" as "2:05 PM". */
export function showTime(text: string): string {
  const hour = Number(text.slice(0, 2));
  return `${hour % 12 || 12}:${text.slice(3)} ${hour < 12 ? "AM" : "PM"}`;
}

export type Taught = { name: string; subjects: Partial<Record<Subject, string | null>>; timetable: Timetable };
export type Lesson = { day: number; start: string; end: string; subject: Subject; className: string };

/** Everything one teacher teaches in a week, in order. */
export function lessonsOf(teacherId: string, classes: Taught[]): Lesson[] {
  return classes
    .flatMap((c) => c.timetable.flatMap((p) => (p.isBreak ? [] : p.subjects.flatMap((subject, day) =>
      subject && c.subjects[subject] === teacherId ? [{ day, start: p.start, end: p.end, subject, className: c.name }] : []))))
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

/** Times when a teacher of this class would have to be in another class too. */
export function clashes(mine: Taught, others: Taught[]): { teacherId: string; day: number; start: string; subject: Subject; className: string }[] {
  const teachers = [...new Set(Object.values(mine.subjects).filter((id): id is string => Boolean(id)))];
  return teachers.flatMap((teacherId) => {
    const busy = lessonsOf(teacherId, others);
    return lessonsOf(teacherId, [mine]).flatMap((lesson) => {
      const other = busy.find((b) => b.day === lesson.day && b.start < lesson.end && lesson.start < b.end);
      return other ? [{ teacherId, day: lesson.day, start: lesson.start, subject: lesson.subject, className: other.className }] : [];
    });
  });
}
