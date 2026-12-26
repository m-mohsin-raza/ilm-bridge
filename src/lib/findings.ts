// What the weekly check looks for. Calculated here, never by the AI.
// No database and no login in this file, so it is easy to test: npm run test:numbers
import { marksPercent, type Quiz, type studentResults } from "./calculate";
import { shortDate } from "./messages";
import { SUBJECTS } from "./subjects";

export const LAST_DAYS = 10; // school days
export const MANY_ABSENT = 3;
export const BIG_FALL = 25; // in points: from 75% to 50%. One quiz with 6 instead of 8 is normal.
const RECENT_DAYS = 30;
const FEWEST_TO_COMPARE = 5; // students

/** date is the newest day or quiz behind it. */
export type Finding = { text: string; date: string };
type Student = { id: string } & Pick<ReturnType<typeof studentResults>, "days" | "quizzes">;

/** The newest quiz of a subject against all earlier ones. Null without an earlier one. */
function lastQuiz(quizzes: Quiz[], subject: string) {
  const own = quizzes.filter((q) => q.subject === subject);
  const last = own.at(-1);
  if (!last) return null;
  const before = marksPercent(own.filter((q) => q.date !== last.date));
  const now = marksPercent(own.filter((q) => q.date === last.date));
  return before === null || now === null ? null : { subject, topic: last.topic, date: last.date, before, now, fall: before - now };
}

const middle = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

/**
 * Repeated absences and falling marks. If the whole class did worse in a quiz, the quiz was hard:
 * that is one note about the class, and only a child who fell much more than the others is named.
 */
export function classFindings(students: Student[], today: string): { byStudent: Map<string, Finding[]>; aboutClass: Finding[] } {
  const oldest = new Date(Date.parse(today) - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
  const byStudent = new Map<string, Finding[]>();
  const aboutClass: Finding[] = [];
  const add = (id: string, finding: Finding) => byStudent.set(id, [...(byStudent.get(id) ?? []), finding]);

  for (const { id, days } of students) {
    const last = days.slice(-LAST_DAYS);
    const absent = last.filter((d) => d.status === "absent");
    const date = absent.at(-1)?.date;
    if (date && date >= oldest && absent.length >= MANY_ABSENT) add(id, { text: `Absent ${absent.length} of the last ${last.length} school days`, date });
  }

  for (const subject of SUBJECTS) {
    const quizzes = students.flatMap(({ id, quizzes }) => {
      const quiz = lastQuiz(quizzes, subject);
      return quiz && quiz.date >= oldest ? [{ id, ...quiz }] : [];
    });
    for (const date of new Set(quizzes.map((q) => q.date))) {
      const same = quizzes.filter((q) => q.date === date);
      const canCompare = same.length >= FEWEST_TO_COMPARE && same.length >= students.length / 2;
      const classFall = canCompare ? Math.max(0, middle(same.map((q) => q.fall))) : 0;
      if (classFall >= BIG_FALL) aboutClass.push({ text: `Most of the class got lower marks in the last ${subject} quiz (${same[0].topic}, ${shortDate(date)})`, date });
      for (const { id, topic, before, now, fall } of same) {
        if (fall - classFall >= BIG_FALL) add(id, { text: `${subject} marks fell from ${before}% to ${now}% in the last quiz (${topic})`, date });
      }
    }
  }
  return { byStudent, aboutClass };
}
