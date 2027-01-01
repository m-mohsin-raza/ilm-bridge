// The numbers on the school's overview page. No database here, so it is easy to test: npm run test:numbers
import { attendancePercent, attendanceTrend, percent, topicKey, type classResults } from "./calculate";
import type { Status, Topic } from "./types";

export type OverviewClass = { id: string; name: string; teacherName: string | null; drafts: number; toTalk: number } & ReturnType<typeof classResults>;

export type HelpStudent = { id: string; rollNo: number; name: string; classId: string; className: string; status: Status; attendance: number | null; average: number | null; topics: Topic[] };

export type Overview = {
  students: number;
  /** Only the classes that took attendance today. */
  today: { present: number; marked: number; classesMarked: number };
  average: number | null;
  needHelp: number;
  classes: {
    id: string; name: string; teacherName: string | null; students: number;
    lastDate: string | null; present: number; marked: number;
    average: number | null; needHelp: number; drafts: number; toTalk: number;
    atRisk: number; // these are in needHelp too
  }[];
  /** The last school days, all classes together. */
  trend: ReturnType<typeof attendanceTrend>;
  /** Low attendance and a weak topic together. */
  atRisk: { id: string; name: string; className: string; topic: string }[];
  weakTopics: { topic: string; subject: string; students: number; classes: string[] }[];
  /** The students behind needHelp, those at risk first, then class by class. */
  helpList: HelpStudent[];
};

const WEAK_TOPICS_SHOWN = 5;

/** Every student counts the same, so a small class does not weigh more than a big one. */
function averageOf(students: { average: number | null }[]): number | null {
  const averages = students.flatMap((s) => s.average ?? []);
  return percent(averages.reduce((sum, a) => sum + a, 0), averages.length * 100);
}

export function schoolOverview(classes: OverviewClass[], today: string): Overview {
  const everyone = classes.flatMap((c) => c.students);
  const rows = classes.map((c) => ({
    id: c.id,
    name: c.name,
    teacherName: c.teacherName,
    students: c.students.length,
    lastDate: c.lastDate,
    present: c.presentCount,
    marked: c.students.filter((s) => s.days.some((d) => d.date === c.lastDate)).length,
    average: averageOf(c.students),
    needHelp: c.students.filter((s) => s.status !== "on_track").length,
    atRisk: c.students.filter((s) => s.status === "at_risk").length,
    drafts: c.drafts,
    toTalk: c.toTalk,
  }));

  const topics = new Map<string, Overview["weakTopics"][number]>();
  for (const { name, weakestTopics } of classes) {
    for (const t of weakestTopics) {
      const entry = topics.get(topicKey(t)) ?? { topic: t.topic, subject: t.subject, students: 0, classes: [] };
      entry.students += t.students.length;
      entry.classes.push(name);
      topics.set(topicKey(t), entry);
    }
  }

  const markedToday = rows.filter((c) => c.lastDate === today);
  return {
    students: everyone.length,
    today: {
      present: markedToday.reduce((sum, c) => sum + c.present, 0),
      marked: markedToday.reduce((sum, c) => sum + c.marked, 0),
      classesMarked: markedToday.length,
    },
    average: averageOf(everyone),
    needHelp: everyone.filter((s) => s.status !== "on_track").length,
    classes: rows,
    trend: attendanceTrend(everyone),
    atRisk: classes.flatMap((c) =>
      c.students.filter((s) => s.status === "at_risk").map((s) => ({ id: s.id, name: s.name, className: c.name, topic: s.weakTopics[0]?.topic ?? "" })),
    ),
    weakTopics: [...topics.values()].sort((a, b) => b.students - a.students).slice(0, WEAK_TOPICS_SHOWN),
    helpList: classes
      .flatMap((c) => c.students.filter((s) => s.status !== "on_track").map((s) => ({
        id: s.id, rollNo: s.rollNo, name: s.name, classId: c.id, className: c.name, status: s.status, attendance: attendancePercent(s.days), average: s.average, topics: s.weakTopics,
      })))
      .sort((a, b) => Number(b.status === "at_risk") - Number(a.status === "at_risk")),
  };
}
