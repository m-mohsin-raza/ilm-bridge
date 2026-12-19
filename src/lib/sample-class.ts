import "server-only";
import sample from "../../data/sample/class.json";
import type { StudentRecord } from "./class-data";
import type { Attendance, Lang } from "./types";

/** The made-up class in the same shape as the database, for sample mode and tests. */
export function sampleRecords(): StudentRecord[] {
  const quizzes = new Map(sample.assessments.map((a) => [a.key, a]));
  return sample.students.map((s) => ({
    id: `sample-${s.roll_no}`,
    roll_no: s.roll_no,
    name: s.name,
    parent_name: s.parent_name,
    preferred_language: s.preferred_language as Lang,
    attendance: sample.attendance
      .filter((a) => a.roll_no === s.roll_no)
      .map((a) => ({ date: a.date, status: a.status as Attendance })),
    marks: sample.marks
      .filter((m) => m.roll_no === s.roll_no)
      .map((m) => {
        const { subject, topic, title, total, date } = quizzes.get(m.assessment_key)!;
        return { obtained: m.obtained, assessments: { subject, topic, title, total_marks: total, date } };
      }),
  }));
}
