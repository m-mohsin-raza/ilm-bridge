import type { Attendance } from "./types";

// Numbers for the report card and the monthly attendance. No database here, so it is easy to test: npm run test:school

export type ReportMark = { subject: string; obtained: number; total: number };
export type SubjectResult = { subject: string; tests: number; obtained: number; total: number; percent: number; grade: string };

/** The usual grades in Pakistani schools. */
export const GRADE_STEPS = [[80, "A+"], [70, "A"], [60, "B"], [50, "C"], [40, "D"]] as const;
export const gradeOf = (percent: number): string => GRADE_STEPS.find(([from]) => percent >= from)?.[1] ?? "F";

function sum(subject: string, marks: ReportMark[]): SubjectResult {
  // Whole hundredths, so 0.1 + 0.2 is 0.3.
  const add = (pick: (m: ReportMark) => number) => Math.round(marks.reduce((all, m) => all + pick(m), 0) * 100) / 100;
  const obtained = add((m) => m.obtained);
  const total = add((m) => m.total);
  const percent = total > 0 ? Math.round((obtained / total) * 100) : 0;
  return { subject, tests: marks.length, obtained, total, percent, grade: gradeOf(percent) };
}

/** One line for each subject, and all of them together. total is null without any marks. */
export function reportResults(marks: ReportMark[]): { subjects: SubjectResult[]; total: SubjectResult | null } {
  const names = [...new Set(marks.map((m) => m.subject))].sort();
  return { subjects: names.map((name) => sum(name, marks.filter((m) => m.subject === name))), total: marks.length > 0 ? sum("Total", marks) : null };
}

export type DayStatus = { date: string; status: Attendance };
export function countDays(days: DayStatus[]) {
  const count = (status: Attendance) => days.filter((d) => d.status === status).length;
  const present = count("present");
  return { present, absent: count("absent"), leave: count("leave"), total: days.length, percent: days.length > 0 ? Math.round((present / days.length) * 100) : null };
}

/** The school year starts in April. */
export function yearStart(today: string): string {
  const year = Number(today.slice(0, 4));
  return `${today.slice(5) >= "04-01" ? year : year - 1}-04-01`;
}

export const isMonth = (text: unknown): text is string => typeof text === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(text);
export function monthEnds(month: string): { from: string; to: string } {
  const [year, number] = month.split("-").map(Number);
  return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, "0")}` };
}

export type MonthStudent = { id: string; rollNo: number; name: string; days: DayStatus[] };
/** Only days on which somebody's attendance was saved. */
export function monthTable(students: MonthStudent[], month: string) {
  const inMonth = students.map((s) => ({ ...s, days: s.days.filter((d) => d.date.startsWith(`${month}-`)) }));
  const dates = [...new Set(inMonth.flatMap((s) => s.days.map((d) => d.date)))].sort();
  return {
    dates,
    rows: inMonth.map((s) => ({ id: s.id, rollNo: s.rollNo, name: s.name, cells: dates.map((date) => s.days.find((d) => d.date === date)?.status ?? null), count: countDays(s.days) })),
  };
}
