import "server-only";
import sample from "../../data/sample/class.json";
import type { StudentRecord } from "./class-data";
import type { ClassStudent, Reading } from "./register";
import type { Attendance, Lang, ScanDetails } from "./types";

/** The made-up class in the same shape as the database, for sample mode and tests. */
export function sampleRecords(): StudentRecord[] {
  const quizzes = new Map(sample.assessments.map((a) => [a.key, a]));
  return sample.students.map((s) => ({
    id: `sample-${s.roll_no}`,
    roll_no: s.roll_no,
    name: s.name,
    parent_name: s.parent_name,
    parent_phone: s.parent_phone,
    parent_token: `sample-${s.roll_no}`,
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

export function sampleClassList(): ClassStudent[] {
  return sample.students.map((s) => ({ studentId: `sample-${s.roll_no}`, rollNo: s.roll_no, name: s.name }));
}

/** What the AI would read from a photo. Two rows are unclear, as in the design. */
export function sampleReading(details: ScanDetails): Reading {
  return {
    isRegister: true,
    rows: sample.students.map(({ roll_no: rollNo, name }) => {
      const value =
        details.kind === "marks"
          ? String(Math.min(details.total, sample.marks.find((m) => m.roll_no === rollNo)!.obtained))
          : sample.attendance.filter((a) => a.roll_no === rollNo).at(-1)!.status;
      return { rollNo, name, written: value, value, sure: rollNo !== 5 && rollNo !== 8 };
    }),
  };
}

export const sampleQuizzes = sample.assessments.map(({ subject, topic }) => ({ subject, topic }));
