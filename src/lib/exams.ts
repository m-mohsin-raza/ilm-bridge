import { z } from "zod";
import { gradeOf, reportResults, type SubjectResult } from "./report";
import { SUBJECTS, type Subject } from "./subjects";

// Exams of the school: the date sheet, the marks and the result cards. No database here: npm run test:school

export type ExamForm = { name: string; from: string; to: string };
/** Everything is text until it is checked. */
export type PaperForm = { subject: Subject; date: string; start: string; total: string };
export type Paper = { id: string; classId: string; subject: Subject; date: string; start: string; total: number };
export type Exam = { id: string; name: string; from: string; to: string; datesOut: boolean; resultsOut: boolean };
/** marked: how many students have a mark or were absent. */
export type SchoolExam = Exam & { papers: (Paper & { marked: number })[] };

const MAX_DAYS = 60;
const DAY_MS = 86_400_000;

export const examForm = z
  .object({
    name: z.string().trim().min(1, "Type a name, like Mid-term 2027.").max(60, "Use 60 letters or fewer for the name."),
    from: z.iso.date("Choose the first day."),
    to: z.iso.date("Choose the last day."),
  })
  .refine((e) => e.to >= e.from, "The last day is before the first day.")
  .refine((e) => Date.parse(e.to) - Date.parse(e.from) <= MAX_DAYS * DAY_MS, `An exam can take ${MAX_DAYS} days at most.`);
export type CheckedExam = z.output<typeof examForm>;

const paper = z.object({
  subject: z.enum(SUBJECTS),
  date: z.iso.date("Choose a date for every paper."),
  start: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, "Choose a correct time, or leave it empty."),
  total: z.string().trim().regex(/^\d+(\.\d+)?$/, "Type the total marks of every paper as a number.").transform(Number).refine((n) => n > 0 && n <= 1000, "The total must be from 1 to 1000."),
});
export type CheckedPaper = z.output<typeof paper>;

/** The date sheet of one class. */
export const dateSheet = ({ from, to }: Pick<Exam, "from" | "to">) =>
  z.array(paper).max(SUBJECTS.length)
    .refine((all) => new Set(all.map((p) => p.subject)).size === all.length, "A subject is in the date sheet twice.")
    .refine((all) => all.every((p) => p.date >= from && p.date <= to), "A paper is outside the days of this exam.")
    .refine((all) => new Set(all.map((p) => `${p.date} ${p.start}`)).size === all.length, "Two papers are at the same time.");

export type ExamMark = { obtained: number | null; absent: boolean };
/** "A" for absent, a number, or empty for not typed yet. */
const mark = z.string().trim().transform((text, context): ExamMark | null => {
  if (text === "") return null;
  if (/^(a|ab|absent)$/i.test(text)) return { obtained: null, absent: true };
  if (/^\d+(\.\d+)?$/.test(text)) return { obtained: Number(text), absent: false };
  context.addIssue({ code: "custom", message: "Type each mark as a number, or A for absent." });
  return z.NEVER;
});
export const examMarks = (total: number) => z.record(z.guid(), mark).refine((all) => Object.values(all).every((m) => !m || m.absent || m.obtained! <= total), `A mark is higher than ${total}.`);
export const showMark = (m: ExamMark | null | undefined) => (!m ? "" : m.absent ? "A" : String(m.obtained));

/** absent and missing papers are shown in words. An absent paper counts as 0, a missing one is left out. */
export type CardLine = { subject: Subject; total: number; mark: ExamMark | null; percent: number | null; grade: string };
export type ExamResult = { lines: CardLine[]; total: SubjectResult | null; missing: number };

export function examResult(papers: { subject: Subject; total: number; mark: ExamMark | null }[]): ExamResult {
  const lines = [...papers].sort((a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject)).map((p): CardLine => {
    const percent = p.mark ? Math.round(((p.mark.obtained ?? 0) / p.total) * 100) : null;
    return { ...p, percent, grade: percent === null ? "" : gradeOf(percent) };
  });
  const counted = lines.filter((l) => l.mark).map((l) => ({ subject: l.subject, obtained: l.mark!.obtained ?? 0, total: l.total }));
  return { lines, total: reportResults(counted).total, missing: lines.length - counted.length };
}
