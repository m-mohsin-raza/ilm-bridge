import { z } from "zod";
import { todayInPakistan } from "./register";

// The rules for correcting a saved quiz. No database here: npm run test:school

export type QuizMark = { studentId: string; rollNo: number; name: string; obtained: number | null };
export type Quiz = {
  id: string; title: string; subject: string; topic: string; date: string; total: number;
  marked: number;             // students with a mark, also those who left the class
  average: number | null;     // percent
  marks: QuizMark[];          // every student of the class now
};
/** Everything is text until it is checked. marks: student id to mark, empty for no mark. */
export type QuizForm = { topic: string; date: string; total: string; marks: Record<string, string> };

const number = (message: string) => z.string().trim().regex(/^\d+(\.\d+)?$/, message).transform(Number);

export const quizForm = z
  .object({
    topic: z.string().trim().min(1, "Type the topic.").max(80, "Use 80 letters or fewer for the topic."),
    date: z.iso.date("Choose a correct date.").refine((d) => d <= todayInPakistan(), "The date is in the future."),
    total: number("Type the total marks as a number.").refine((n) => n > 0 && n <= 1000, "The total must be from 1 to 1000."),
    marks: z.record(z.guid(), z.string().trim().transform((m) => m || null).pipe(number("Type each mark as a number, or leave it empty.").nullable())),
  })
  .refine((q) => Object.values(q.marks).every((m) => m === null || m <= q.total), "A mark is higher than the total.")
  .refine((q) => Object.values(q.marks).some((m) => m !== null), "A quiz needs at least one mark. To remove it, delete the quiz.");
export type CheckedQuiz = z.output<typeof quizForm>;

/** What changed, for the activity record. Empty if nothing did. */
export function quizChanges(old: Pick<Quiz, "topic" | "date" | "total" | "marks">, now: CheckedQuiz): string[] {
  const line = (label: string, a: string | number, b: string | number) => (a === b ? [] : [`${label} ${a} to ${b}`]);
  return [
    ...line("topic", old.topic, now.topic),
    ...line("date", old.date, now.date),
    ...line("total", old.total, now.total),
    ...old.marks.flatMap((m) => (m.studentId in now.marks ? line(m.name, m.obtained ?? "no mark", now.marks[m.studentId] ?? "no mark") : [])),
  ];
}
