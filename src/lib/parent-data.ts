import "server-only";
import type { CalendarEvent } from "./calendar";
import { readParentEvents } from "./calendar-data";
import { DAYS_SHOWN, topicKey, WEAK_BELOW, weeklyMarks } from "./calculate";
import { results, STUDENT_COLUMNS, thisYear, WEEK_MS, type StudentRecord } from "./class-data";
import { readUnpaidFees } from "./fee-data";
import type { ParentFee } from "./fees";
import type { ParentHomework } from "./homework";
import { readParentHomework } from "./homework-data";
import { readComingPapers, readStudentExams, type ComingPaper, type StudentExam } from "./exam-data";
import { readParentMeetings } from "./meeting-data";
import type { ParentMeetings } from "./meetings";
import { readSiblingIds } from "./siblings";
import { readStudentPhoto } from "./student-photo";
import type { Leave } from "./leave";
import { readStudentLeave } from "./leave-data";
import type { PracticeSet } from "./practice";
import { readParentPractice } from "./practice-data";
import type { MessageRow } from "./messages";
import { todayInPakistan } from "./register";
import type { Notice, StudyNote } from "./share";
import { readNotes, readNotices } from "./share-data";
import { createDb } from "./supabase/server";
import { toTimetable, type Timetable } from "./timetable";
import type { ParentPage, ParentUpdate, Sibling, Topic } from "./types";
import { storedVoices } from "./voice";

// Nothing here checks who is reading, so only call it after parentAccess() in parent-access.ts.
// Only what the parent should see leaves this file.

type ApprovedMessage = Pick<MessageRow, "id" | "reply" | "language" | "summary" | "tip" | "audio_url" | "absence_date"> & { approved_at?: string | null };

const UPDATES_SHOWN = 3;
const EVENTS_SHOWN = 4;

/** The alert stays on the page for a week, and goes away if the teacher corrects the attendance. */
function isCurrent(alert: ApprovedMessage, student: StudentRecord): boolean {
  const { absence_date: date } = alert;
  return date !== null
    && Date.now() - Date.parse(date) < WEEK_MS
    && student.attendance.some((a) => a.date === date && a.status === "absent");
}

/** Earlier messages and missed days, newest first. The day in the absence alert is not repeated. */
function latestUpdates(student: StudentRecord, older: ApprovedMessage[], alertDate: string | null): ParentUpdate[] {
  const updates: ParentUpdate[] = [
    ...older.flatMap((m): ParentUpdate[] =>
      m.approved_at ? [{ kind: "message", date: todayInPakistan(new Date(m.approved_at)), summary: m.summary, language: m.language }] : [],
    ),
    ...thisYear(student).attendance.flatMap((a): ParentUpdate[] => (a.status === "present" || a.date === alertDate ? [] : [{ kind: a.status, date: a.date }])),
  ];
  return updates.sort((a, b) => b.date.localeCompare(a.date)).slice(0, UPDATES_SHOWN);
}

/** What belongs to this child's weak topics comes first. */
function weakFirst<T extends { subject: string; topic: string }>(all: T[], topics: Topic[]): (T & { isWeak: boolean })[] {
  const weak = new Set(topics.filter((t) => t.percent < WEAK_BELOW).map(topicKey));
  return all.map((one) => ({ ...one, isWeak: weak.has(topicKey(one)) })).sort((a, b) => Number(b.isWeak) - Number(a.isWeak));
}

type Shared = { notices: Notice[]; notes: StudyNote[]; fees: ParentFee[]; timetable: Timetable; events: CalendarEvent[]; homework: ParentHomework[]; leave: Leave[]; practice: PracticeSet[]; photo: string | null; papers: ComingPaper[]; exams: StudentExam[]; meetings: ParentMeetings; siblings: Sibling[] };
const NOTHING: Shared = { notices: [], notes: [], fees: [], timetable: [], events: [], homework: [], leave: [], practice: [], photo: null, papers: [], exams: [], meetings: { mine: [], free: [] }, siblings: [] };

export function toParentPage(
  student: StudentRecord,
  className: string,
  message: ApprovedMessage | null,
  alert: ApprovedMessage | null = null,
  links: Map<string, string> = new Map(),
  older: ApprovedMessage[] = [],
  shared: Shared = NOTHING,
): ParentPage {
  const absence = alert && isCurrent(alert, student) ? alert : null;
  const voiceUrl = (m: ApprovedMessage) => (m.audio_url && links.get(m.audio_url)) || null;
  const { average, attendancePercent, topics, days, quizzes } = results(student);
  return {
    studentName: student.name,
    className,
    // The page uses the language of the message, so a parent never sees half Urdu and half English.
    language: message?.language ?? absence?.language ?? student.preferred_language,
    absence: absence && { id: absence.id, reply: absence.reply ?? null, summary: absence.summary, language: absence.language, voiceUrl: voiceUrl(absence), approvedAt: absence.approved_at ?? null },
    message: message && { id: message.id, reply: message.reply ?? null, summary: message.summary, tip: message.tip, voiceUrl: voiceUrl(message), approvedAt: message.approved_at ?? null },
    attendancePercent,
    average,
    topics,
    days,
    progress: weeklyMarks(quizzes),
    notices: shared.notices,
    timetable: shared.timetable,
    events: shared.events,
    fees: shared.fees,
    notes: weakFirst(shared.notes, topics),
    today: todayInPakistan(),
    homework: shared.homework,
    leave: shared.leave,
    photo: shared.photo,
    papers: shared.papers,
    exams: shared.exams.map(({ id, classId, name, result: { total } }) => ({ id, classId, name, percent: total?.percent ?? null, grade: total?.grade ?? "" })),
    meetings: shared.meetings,
    siblings: shared.siblings,
    // Without the name of the teacher and the state, which parents do not need.
    practice: weakFirst(shared.practice.map(({ id, subject, topic, questions }) => ({ id, subject, topic, questions })), topics),
    updates: latestUpdates(student, older, absence?.absence_date ?? null),
  };
}

/** The brothers and sisters, each with two numbers. */
async function readSiblings(studentId: string): Promise<Sibling[]> {
  const ids = (await readSiblingIds(studentId)).map((s) => s.id);
  if (ids.length === 0) return [];
  const { data, error } = await createDb().from("students").select(`${STUDENT_COLUMNS}, classes!inner(name)`).in("id", ids)
    .order("date", { referencedTable: "attendance", ascending: false }).limit(DAYS_SHOWN, { referencedTable: "attendance" })
    .overrideTypes<(StudentRecord & { classes: { name: string } })[], { merge: false }>();
  if (error) throw new Error(`Could not read the brothers and sisters: ${error.message}`);
  return data.map((s) => {
    const { average, attendancePercent } = results(s);
    return { id: s.id, name: s.name, className: s.classes.name, attendance: attendancePercent, average };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** Null if the link is wrong, or the student no longer studies here. */
export async function readParentPage(token: string): Promise<ParentPage | null> {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  const db = createDb();

  const { data: student, error } = await db
    .from("students")
    .select(`${STUDENT_COLUMNS}, classes!inner(id, name, timetable)`)
    .eq("parent_token", token)
    .eq("status", "active")
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_SHOWN, { referencedTable: "attendance" })
    .maybeSingle()
    .overrideTypes<StudentRecord & { classes: { id: string; name: string; timetable: unknown } }, { merge: false }>();
  if (error) throw new Error(`Could not read the parent page: ${error.message}`);
  if (!student) return null;

  // Only what the teacher approved. "sent" means it was approved and then opened in WhatsApp.
  const newest = async (kind: MessageRow["kind"], count: number) => {
    const { data, error: messageError } = await db
      .from("messages")
      .select("id, reply, language, summary, tip, audio_url, absence_date, approved_at")
      .eq("student_id", student.id)
      .eq("kind", kind)
      .in("status", ["approved", "sent"])
      .order(kind === "absence" ? "absence_date" : "approved_at", { ascending: false })
      .limit(count)
      .overrideTypes<ApprovedMessage[], { merge: false }>();
    if (messageError) throw new Error(`Could not read the teacher's message: ${messageError.message}`);
    return data ?? [];
  };
  const [[message = null, ...older], [alert = null], notices, notes, fees, events, homework, leave, practice, photo, papers, exams, meetings, siblings] = await Promise.all([
    newest("progress", 1 + UPDATES_SHOWN),
    newest("absence", 1),
    readNotices(student.classes.id),
    readNotes(student.classes.id),
    readUnpaidFees(student.id),
    readParentEvents(todayInPakistan(), EVENTS_SHOWN),
    readParentHomework(student.classes.id, student.id),
    readStudentLeave(student.id),
    readParentPractice(student.classes.id),
    readStudentPhoto(student.id),
    readComingPapers(student.classes.id, todayInPakistan()),
    readStudentExams(student.id),
    readParentMeetings(student.classes.id, student.id),
    readSiblings(student.id),
  ]);

  const links = await storedVoices().links([message, alert].flatMap((m) => m?.audio_url ?? []));
  return toParentPage(student, student.classes.name, message, alert, links, older, { notices, notes, fees, timetable: toTimetable(student.classes.timetable), events, homework, leave, practice, photo, papers, exams, meetings, siblings });
}

/** The child behind a link, for the report card. */
export async function readLinkedStudent(token: string): Promise<{ id: string; language: StudentRecord["preferred_language"] } | null> {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  const { data, error } = await createDb().from("students").select("id, preferred_language").eq("parent_token", token).eq("status", "active").maybeSingle();
  if (error) throw new Error(`Could not read the student: ${error.message}`);
  return data && { id: data.id, language: data.preferred_language };
}
