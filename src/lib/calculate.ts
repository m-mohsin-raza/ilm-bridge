// Every number in the app is calculated here, never by the AI.
// No database and no login in this file, so it is easy to test: npm run test:numbers
import type { Attendance, ClassPage, Day, Status, StudentPage, Topic } from "./types";

export const WEAK_BELOW = 50; // topic marks, in %
export const LOW_ATTENDANCE_BELOW = 75; // in %
export const DAYS_SHOWN = 25;

export type Quiz = StudentPage["quizzes"][number];

/** Whole percent, or null if there is nothing to divide by. Status uses this same rounded number, so it always agrees with the screen. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export function marksPercent(quizzes: Quiz[]): number | null {
  const sum = (pick: (q: Quiz) => number) => quizzes.reduce((total, q) => total + pick(q), 0);
  return percent(sum((q) => q.obtained), sum((q) => q.total));
}

/** Present days out of all recorded days. Absent and leave both count as not present. */
export function attendancePercent(days: { status: Attendance }[]): number | null {
  return percent(days.filter((d) => d.status === "present").length, days.length);
}

export const topicKey = (t: { subject: string; topic: string }) =>
  `${t.subject.trim().toLowerCase()}|${t.topic.trim().toLowerCase()}`;

/** One result per topic, lowest first. English Comprehension and Urdu Comprehension stay separate. */
export function topicResults(quizzes: Quiz[]): Topic[] {
  const groups = new Map<string, Quiz[]>();
  for (const quiz of quizzes) {
    const group = groups.get(topicKey(quiz));
    if (group) group.push(quiz);
    else groups.set(topicKey(quiz), [quiz]);
  }
  return [...groups.values()]
    .flatMap((group) => {
      const result = marksPercent(group);
      return result === null ? [] : [{ subject: group[0].subject, topic: group[0].topic, percent: result }];
    })
    .sort((a, b) => a.percent - b.percent);
}

export function studentStatus(attendance: number | null, topics: Topic[]): Status {
  const lowAttendance = attendance !== null && attendance < LOW_ATTENDANCE_BELOW;
  const weakTopic = topics.some((t) => t.percent < WEAK_BELOW);
  if (lowAttendance && weakTopic) return "at_risk";
  return lowAttendance || weakTopic ? "needs_help" : "on_track";
}

/** "Ali Hassan" as "Ali". Muhammad, Syed or Abdul alone does not say which child, so then the full name is used. */
export function shortName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return /^(m[uo]ha?mm?[ae]d|md|m|syeda?|abdul)\.?$/i.test(first) ? name.trim() : first;
}

/** Puts one student's records in date order and adds every calculated number. */
export function studentResults(records: { days: Day[]; quizzes: Quiz[] }) {
  const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);
  const days = [...records.days].sort(byDate).slice(-DAYS_SHOWN);
  const quizzes = [...records.quizzes].sort(byDate);
  const topics = topicResults(quizzes);
  const attendance = attendancePercent(days);
  return {
    days,
    quizzes,
    topics,
    weakTopics: topics.filter((t) => t.percent < WEAK_BELOW),
    average: marksPercent(quizzes),
    attendancePercent: attendance,
    status: studentStatus(attendance, topics),
  };
}

/** Marks of each subject together, best first. */
export function subjectMarks(quizzes: Quiz[]): { subject: string; percent: number }[] {
  return [...new Set(quizzes.map((q) => q.subject))]
    .flatMap((subject) => {
      const result = marksPercent(quizzes.filter((q) => q.subject === subject));
      return result === null ? [] : [{ subject, percent: result }];
    })
    .sort((a, b) => b.percent - a.percent || a.subject.localeCompare(b.subject));
}

const TREND_DAYS = 15;

/** Present students on each of the last school days, in %. A day that only a few students have is left out. */
export function attendanceTrend(students: { days: Day[] }[]): { date: string; percent: number; present: number; marked: number }[] {
  const perDay = new Map<string, { present: number; marked: number }>();
  for (const { date, status } of students.flatMap((s) => s.days)) {
    const day = perDay.get(date) ?? { present: 0, marked: 0 };
    perDay.set(date, { present: day.present + Number(status === "present"), marked: day.marked + 1 });
  }
  const most = Math.max(0, ...[...perDay.values()].map((d) => d.marked));
  return [...perDay]
    .filter(([, d]) => d.marked >= most / 3)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-TREND_DAYS)
    .map(([date, d]) => ({ date, ...d, percent: percent(d.present, d.marked)! }));
}

const TREND_WEEKS = 8;

/** Marks of one student in each week with a quiz, oldest first. date is the Monday of that week. */
export function weeklyMarks(quizzes: Quiz[]): { date: string; percent: number; quizzes: number }[] {
  const monday = (date: string) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  return [...new Set(quizzes.map((q) => monday(q.date)))]
    .sort()
    .slice(-TREND_WEEKS)
    .flatMap((date) => {
      const week = quizzes.filter((q) => monday(q.date) === date);
      const result = marksPercent(week);
      return result === null ? [] : [{ date, percent: result, quizzes: week.length }];
    });
}

type ClassStudent = ClassPage["students"][number];
const STATUS_ORDER: Record<Status, number> = { at_risk: 0, needs_help: 1, on_track: 2 };

/** The numbers for the whole class: who was present on the last day, who comes first, and the weakest topics. */
export function classResults(students: ClassStudent[]) {
  // The newest day with at least half of the class, so one student's own record does not become "the last day".
  const perDay = new Map<string, number>();
  for (const { date } of students.flatMap((s) => s.days)) perDay.set(date, (perDay.get(date) ?? 0) + 1);
  const dates = [...perDay.keys()].sort().reverse();
  const lastDate = dates.find((date) => perDay.get(date)! >= students.length / 2) ?? dates[0] ?? null;
  const presentCount = students.filter((s) => s.days.some((d) => d.date === lastDate && d.status === "present")).length;

  const lowest = (s: ClassStudent) => s.weakTopics[0]?.percent ?? 100;
  const ordered = [...students].sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || lowest(a) - lowest(b) || a.rollNo - b.rollNo,
  );

  // First names, as in the design. The full name is used when two students share a first name.
  const listName = (name: string) =>
    students.filter((s) => shortName(s.name) === shortName(name)).length > 1 ? name : shortName(name);

  const weak = new Map<string, { topic: string; subject: string; students: string[]; lowest: number }>();
  for (const student of ordered) {
    for (const t of student.weakTopics) {
      const entry = weak.get(topicKey(t)) ?? { topic: t.topic, subject: t.subject, students: [], lowest: 100 };
      entry.students.push(listName(student.name));
      entry.lowest = Math.min(entry.lowest, t.percent);
      weak.set(topicKey(t), entry);
    }
  }
  const weakestTopics = [...weak.values()]
    .sort((a, b) => b.students.length - a.students.length || a.lowest - b.lowest)
    .map(({ topic, subject, students: names }) => ({ topic, subject, students: names }));

  return { lastDate, presentCount, students: ordered, weakestTopics };
}
