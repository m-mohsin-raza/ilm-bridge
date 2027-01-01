import { z } from "zod";
import type { Subject } from "./subjects";
import { lessonsOf, type Taught } from "./timetable";

// Who is away on one day, and who can take their lessons. No database here, so it is easy to test: npm run test:school

export const STAFF_STATUS = { present: "Present", late: "Late", absent: "Absent", leave: "Leave" } as const;
export type StaffStatus = keyof typeof STAFF_STATUS;
export const staffDayForm = z.record(z.guid(), z.enum(["present", "late", "absent", "leave"]));
export const isAway = (status: StaffStatus | null) => status === "absent" || status === "leave";

export type CoverClass = Taught & { id: string };
export type Substitute = { classId: string; start: string; subject: Subject; absentId: string; teacherId: string };
/** One lesson without its teacher. free: who has no lesson at that time. */
export type OpenLesson = { classId: string; className: string; start: string; end: string; subject: Subject; absentId: string; substituteId: string | null; free: string[] };

/** Monday is 0 and Sunday is 6, as in the timetable. */
export const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

const overlap = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end;

/** Every lesson of the people who are away on this date. teachers: who may take a lesson. */
export function openLessons(date: string, away: string[], teachers: string[], classes: CoverClass[], substitutes: Substitute[]): OpenLesson[] {
  const day = weekday(date);
  const lessons = (teacherId: string) => classes.flatMap((c) => lessonsOf(teacherId, [c]).filter((l) => l.day === day).map((l) => ({ ...l, classId: c.id })));
  const open = away.flatMap((absentId) => lessons(absentId).map((l) => ({ ...l, absentId })));
  const taken = (l: { classId: string; start: string; absentId: string }) => substitutes.find((s) => s.classId === l.classId && s.start === l.start && s.absentId === l.absentId)?.teacherId ?? null;
  const here = teachers.filter((id) => !away.includes(id)).map((id) => ({ id, busy: lessons(id) }));
  return open
    .map((l) => ({
      classId: l.classId, className: l.className, start: l.start, end: l.end, subject: l.subject, absentId: l.absentId, substituteId: taken(l),
      free: here.filter((t) => !t.busy.some((b) => overlap(b, l)) && !open.some((o) => o !== l && taken(o) === t.id && overlap(o, l))).map((t) => t.id),
    }))
    .sort((a, b) => a.start.localeCompare(b.start) || a.className.localeCompare(b.className, "en", { numeric: true }));
}
