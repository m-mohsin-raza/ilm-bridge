import type { ComingPaper } from "./exam-data";
import type { ParentMeetings } from "./meetings";
import type { CalendarEvent } from "./calendar";
import type { ParentFee } from "./fees";
import type { ParentHomework } from "./homework";
import type { Leave } from "./leave";
import type { PracticeSet } from "./practice";
import type { Notice, StudyNote } from "./share";
import type { Subject } from "./subjects";
import type { Timetable } from "./timetable";
import type { WhatsAppStatus } from "./whatsapp-message";

export type Lang = "ur" | "en";
export type Attendance = "present" | "absent" | "leave";
export type Status = "on_track" | "needs_help" | "at_risk";

/** The button a parent tapped. "talked": the teacher has spoken to them since. */
export type Reply = "understood" | "talk" | "talked";

export type Topic = { subject: string; topic: string; percent: number };
export type Day = { date: string; status: Attendance }; // "2026-12-18"

export type ClassPage = {
  className: string;
  teacherName: string;
  lastDate: string | null;
  presentCount: number;
  messagesToReview: number;       // all drafts
  absentToReview: number;         // how many of those are absence alerts
  parentsToTalk: number;          // parents who tapped "I want to talk to the teacher"
  weeklyCheck: { last: string | null; isAutomatic: boolean }; // last is a moment
  toWrite: string[];              // student ids for writeMessages(), still without a recent message
  students: {
    id: string; rollNo: number; name: string;
    days: Day[]; average: number | null; weakTopics: Topic[]; status: Status;
  }[];
  weakestTopics: { topic: string; subject: string; students: string[] }[];
  subjects: { subject: string; percent: number }[]; // marks of the class, best first
};

/** What one check found. Problems that were already in a message are left out. */
export type WeeklyCheck = {
  students: { id: string; name: string; reasons: string[]; message: "written" | "failed" | "no_marks" }[];
  aboutClass: string[];
};

export type StudentPage = {
  id: string; rollNo: number; name: string;
  parentName: string; language: Lang;
  average: number | null; topics: Topic[]; days: Day[];
  quizzes: { title: string; subject: string; topic: string; obtained: number; total: number; date: string }[];
};

// What the teacher fills in before a photo is read
export type ScanDetails =
  | { kind: "attendance"; date: string }
  | { kind: "marks"; subject: string; topic: string; total: number; date: string };

// One row in the check table. value is a mark, or an attendance status, or null
export type ScanRow = {
  studentId: string; rollNo: number; name: string;
  value: number | Attendance | null; unclear: boolean;
};

// What readPhoto() gives back. "unreadable": show "We could not read this photo".
// "failed": show "Something went wrong" (internet, or the free AI limit).
export type ScanResult =
  | { ok: true; rows: ScanRow[] }
  | { ok: false; reason: "unreadable" | "failed" };

// For the scan form, and for typing by hand
export type ScanForm = {
  today: string;                                // newest date the teacher can choose
  topics: { subject: string; topic: string }[]; // old topics, to suggest
  subjects: Subject[];                          // the ones this teacher may mark
  canTakeAttendance: boolean;                   // only the class teacher
  emptyRows: ScanRow[];                         // every student in roll number order, no values
  onLeave: { studentId: string; from: string; to: string }[]; // approved leave, filled in for the teacher
  holidays: CalendarEvent[];                    // to warn before attendance on a day without school
};

export type Message = {
  id: string; studentId: string; studentName: string; parentName: string;
  kind: "progress" | "absence";
  reason: string;                 // "Fractions" or "Absent on 18 December"
  writtenAt: string;              // the moment it was written
  language: Lang;
  body: string;                   // full WhatsApp text, exactly as it will be sent
  greeting: string;               // start of body: hello and who is writing, cannot be edited
  summary: string;                // editable part of body
  tip: string | null;             // second editable part; null for an absence alert
  signOff: string;                // teacher's name, cannot be edited
  voiceUrl: string | null;        // voice note, null until makeVoice(). The link works for one day
  status: "draft" | "approved" | "skipped" | "sent"; // "sent" = opened in WhatsApp
  facts: { title: string; lines: string[] }[];
  phone: string;                  // "+92 300 0000001"
  waLink: string | null;          // null until the teacher approves
  parentLink: string;
  reply: Reply | null;
  whatsapp: { status: WhatsAppStatus; error: string | null } | null; // null: not sent by the app itself
  alerted: boolean;               // an alert for it went to the parent's phone
};

/** One earlier message or missed day on the parent page. */
export type ParentUpdate =
  | { kind: "absent" | "leave"; date: string }
  | { kind: "message"; date: string; summary: string; language: Lang };

/** A brother or sister, with the same parent number. */
export type Sibling = { id: string; name: string; className: string; attendance: number | null; average: number | null };

export type ParentPage = {
  photo: string | null;
  papers: ComingPaper[]; // the date sheet of the next exams
  exams: { id: string; classId: string; name: string; percent: number | null; grade: string }[]; // with results that are out
  meetings: ParentMeetings;
  siblings: Sibling[];
  studentName: string; className: string; language: Lang;
  // Latest approved absence alert, for a week after the absence. It may be in another language than the page.
  absence: { id: string; reply: Reply | null; summary: string; language: Lang; voiceUrl: string | null; approvedAt: string | null } | null;
  // Latest approved progress message.
  message: { id: string; reply: Reply | null; summary: string; tip: string | null; voiceUrl: string | null; approvedAt: string | null } | null;
  attendancePercent: number | null; average: number | null;
  topics: Topic[]; days: Day[];
  progress: { date: string; percent: number; quizzes: number }[]; // marks of each week, oldest first
  updates: ParentUpdate[]; // newest first
  notices: Notice[];       // for the whole class
  timetable: Timetable;    // empty if the school has not made one
  events: CalendarEvent[]; // holidays, exams and meetings, the nearest first
  fees: ParentFee[];       // not paid yet
  notes: (StudyNote & { isWeak: boolean })[]; // for weak topics first
  today: string;
  homework: ParentHomework[]; // of this child only
  leave: Leave[];             // the last requests
  practice: (Pick<PracticeSet, "id" | "subject" | "topic" | "questions"> & { isWeak: boolean })[]; // for weak topics first
};
