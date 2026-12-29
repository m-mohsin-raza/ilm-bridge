import "server-only";
import { connection } from "next/server";
import { readActivity, type ActivityFilter } from "./activity-data";
import { readQuizzes } from "./quiz-data";
import type { Quiz } from "./quiz";
import { z } from "zod";
import { requireAdmin, requireTeacher, type Teacher } from "./auth";
import { readClassPage, readStudentPage, results, toClassPart, toStudentPage } from "./class-data";
import { messageContext } from "./message-context";
import { listMessages } from "./message-data";
import { readParentPage, toParentPage } from "./parent-data";
import { readFees } from "./fee-data";
import type { FeesPage } from "./fees";
import { subjectMarks } from "./calculate";
import { schoolOverview } from "./overview";
import { readOverview, type SchoolNumbers } from "./overview-data";
import { todayInPakistan } from "./register";
import { sampleMode } from "./sample-mode";
import { readScanForm, toScanForm } from "./scan-data";
import { NO_TEACHERS, type School } from "./school";
import { USUAL_SUBJECTS } from "./subjects";
import { readSchool } from "./school-data";
import { isMonth, yearStart } from "./report";
import { readMonth, readReport } from "./report-data";
import { countRequests, readOwnRequests, readRequest, readRequests } from "./request-data";
import { NO_DETAILS } from "./school-details";
import { readSchoolDetails } from "./school-details-data";
import { upcoming, type CalendarEvent } from "./calendar";
import { readCalendar } from "./calendar-data";
import { readEmail, readOwnProfile, readPeople, type OwnProfile } from "./staff-profile-data";
import { sameStudents, type StudentRequest } from "./student-request";
import { readSchoolNotices } from "./school-notices";
import { readTeacherWeek } from "./timetable-data";
import { readAllStudents, readProfile, readSchoolClass, toProfile } from "./school-students";
import type { SharePage } from "./share";
import { readNotesLink, readSharePage } from "./share-data";
import type { SchoolStudent } from "./student-profile";
import type { ClassPage, Message, ParentPage, ScanForm, StudentPage } from "./types";

// What the pages read. Call these in server components, inside <Suspense>.
// Functions that change something go in src/lib/actions.ts.

/** Everything on the class page, for the class of the logged-in teacher. */
export async function getClassPage(): Promise<ClassPage> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    const part = toClassPart(sampleRecords());
    const { sampleStore } = await import("./sample-messages");
    const drafts = (await sampleStore.list()).filter((m) => m.status === "draft");
    return {
      className: teacher.className,
      teacherName: teacher.name,
      ...part,
      messagesToReview: drafts.length,
      parentsToTalk: 0,
      absentToReview: drafts.filter((m) => m.kind === "absence").length,
      subjects: subjectMarks(sampleRecords().flatMap((r) => results(r).quizzes)),
      weeklyCheck: { last: null, isAutomatic: false },
      toWrite: [],
    };
  }
  return readClassPage(teacher);
}

/** One student of the logged-in teacher's class, or null if there is no such student. Then call notFound(). */
export async function getStudent(id: string): Promise<StudentPage | null> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    const record = sampleRecords().find((s) => s.id === id);
    return record ? toStudentPage(record) : null;
  }
  return z.guid().safeParse(id).success ? readStudentPage(teacher, id) : null;
}

/** The classes and requests of the logged-in teacher, for the page that asks the school about a student. */
export async function getOwnRequests() {
  const { classId, classes, id } = await requireTeacher();
  return { classId, classes: classes.map((c) => ({ id: c.id, name: c.name })), requests: sampleMode ? [] : await readOwnRequests(id) };
}

/** The logged-in teacher's own details. */
export async function getOwnProfile(): Promise<{ teacher: Teacher; profile: OwnProfile }> {
  const teacher = await requireTeacher();
  const empty: OwnProfile = { email: "ayesha@school.example", department: "", responsibilities: "", qualification: "", experience: "", joiningDate: "", form: { phone: "", emergencyPhone: "", dateOfBirth: "", address: "" } };
  return { teacher, profile: sampleMode ? empty : await readOwnProfile(teacher.id) };
}

/** The saved quizzes of the open class, in the subjects of the logged-in teacher. */
export async function getQuizzes(): Promise<{ teacher: Teacher; quizzes: Quiz[] }> {
  const teacher = await requireTeacher();
  return { teacher, quizzes: sampleMode ? [] : await readQuizzes(teacher.classId, teacher.subjects) };
}

/** Everyone who works here, by name, to choose one in the activity record. */
export async function getPeople(): Promise<{ id: string; name: string }[]> {
  await requireAdmin();
  return sampleMode ? [] : readPeople();
}

/** The email of the logged-in person. */
export async function getLoginEmail(): Promise<string> {
  const me = await requireAdmin();
  return sampleMode ? "school@school.example" : readEmail(me.id);
}

/** Who changed what. Only for the school. */
export async function getActivity(filter: ActivityFilter) {
  await requireAdmin();
  return sampleMode ? { lines: [], older: null } : readActivity(filter);
}

/** The academic calendar, for the teachers and the school. */
export async function getCalendar(portal: "school" | "teacher"): Promise<{ events: CalendarEvent[]; today: string }> {
  await (portal === "school" ? requireAdmin() : requireTeacher());
  await connection(); // "today" must be fresh
  return { events: sampleMode ? [] : await readCalendar(), today: todayInPakistan() };
}

/** Requests from teachers. similar: students who may already be in the records. */
export async function getRequests() {
  const { students } = await getAllStudents();
  const { waiting, answered } = sampleMode ? { waiting: [], answered: [] } : await readRequests();
  return { waiting: waiting.map((r) => ({ ...r, similar: sameStudents(r, students) })), answered };
}

/** One waiting request, to fill in the form of a new student. */
export async function getRequest(id: string): Promise<StudentRequest | null> {
  await requireAdmin();
  if (sampleMode || !z.guid().safeParse(id).success) return null;
  const request = await readRequest(id);
  return request?.status === "pending" ? request : null;
}

/** How many teachers' requests wait, for the menu and the dashboard. */
export async function getRequestCount(): Promise<number> {
  await requireAdmin();
  return sampleMode ? 0 : countRequests();
}

/** The school's public page, for everyone. Null if the school has not switched it on. */
export async function getPublicSchool() {
  await connection();
  if (sampleMode) return null;
  const details = await readSchoolDetails();
  if (!details.isPublic || !details.name) return null;
  const today = todayInPakistan();
  return { details, today, events: upcoming((await readCalendar()).filter((e) => e.forParents && e.kind !== "meeting"), today, 5) };
}

/** For the scan page: old topics to suggest, and empty rows for typing by hand. */
export async function getScanForm(): Promise<ScanForm> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    await connection(); // today's date must be fresh
    const { sampleClassList, sampleQuizzes } = await import("./sample-class");
    return toScanForm(teacher, sampleClassList(), sampleQuizzes);
  }
  return readScanForm(teacher);
}

/** Messages to review, approved ones, and those opened in WhatsApp in the last 7 days. */
export async function getMessages(): Promise<Message[]> {
  return listMessages(await messageContext());
}

/** For the parent page. Call parentAccess() first. Null if the link is wrong. */
export async function getParentPage(token: string): Promise<ParentPage | null> {
  await connection(); // always fresh, never saved at build time
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    const { sampleStore } = await import("./sample-messages");
    const student = sampleRecords().find((s) => s.parent_token === token);
    if (!student) return null;
    const { sampleVoices } = await import("./sample-messages");
    const approved = (await sampleStore.list()).filter(
      (m) => m.student_id === student.id && (m.status === "approved" || m.status === "sent"),
    );
    const latest = (kind: Message["kind"]) => approved.findLast((m) => m.kind === kind) ?? null;
    const links = await sampleVoices.links(approved.flatMap((m) => m.audio_url ?? []));
    return toParentPage(student, "Class 6-A", latest("progress"), latest("absence"), links);
  }
  return readParentPage(token);
}

/** Notices and study notes of the open class, for its teachers. */
export async function getSharePage(): Promise<SharePage> {
  const teacher = await requireTeacher();
  if (!sampleMode) return readSharePage(teacher);
  return { className: teacher.className, isClassTeacher: true, subjects: teacher.subjects, topics: [], notices: [], notes: [], notesPath: null };
}

/** For the tuition teacher's link. Null if it is wrong. */
export async function getNotesLink(token: string) {
  await connection();
  return sampleMode ? null : readNotesLink(token);
}

const SAMPLE_CLASS = "00000000-0000-4000-8000-000000000001";

/** All classes and teachers. */
export async function getSchool(): Promise<School> {
  await requireAdmin();
  if (!sampleMode) return readSchool();
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const all = (teacher: string | null) => ({ ...NO_TEACHERS, Maths: teacher, English: teacher, Urdu: teacher, Science: teacher });
  const more = { room: "", taught: USUAL_SUBJECTS, timetable: [] };
  const details = { photo: null, phone: "", qualification: "", experience: "", joiningDate: "", dateOfBirth: "", address: "", emergencyPhone: "", department: "", responsibilities: "" };
  return {
    classes: [
      { id: SAMPLE_CLASS, name: "Class 6-A", students: 20, classTeacher: id(3), subjects: { ...all(id(3)), Maths: id(4) }, ...more },
      { id: id(2), name: "Class 6-B", students: 0, classTeacher: null, subjects: all(null), ...more },
    ],
    teachers: [
      { id: id(3), name: "Miss Ayesha", email: "ayesha@school.example", active: true, position: "senior_teacher", ...details },
      { id: id(4), name: "Sir Bilal", email: "bilal@school.example", active: true, position: "teacher", ...details },
    ],
  };
}

/** Sample mode: the made-up class in the shape of the school's records. */
async function sampleProfiles() {
  const { sampleRecords } = await import("./sample-class");
  return sampleRecords().map((s) =>
    toProfile({
      ...s, class_id: SAMPLE_CLASS, classes: { name: "Class 6-A" }, status: "active", status_date: null, status_note: null,
      admission_no: null, admission_date: null, date_of_birth: null, address: null,
      gender: null, parent_relation: null, other_phone: null, blood_group: null, medical_note: null, previous_school: null,
    }),
  );
}

/** Every student of the school with the list of classes, for the student list and form. */
export async function getAllStudents(): Promise<{ students: SchoolStudent[]; classes: School["classes"] }> {
  const { classes } = await getSchool();
  if (!sampleMode) return { classes, students: await readAllStudents() };
  const students = (await sampleProfiles()).map(({ profile: { id, className, status, form } }) => ({
    id, className, status, name: form.name, rollNo: Number(form.rollNo), classId: form.classId, parentName: form.parentName, phone: form.parentPhone, admissionNo: "",
  }));
  return { classes, students };
}

/** One student for the school, or null. Then call notFound(). */
export async function getProfile(id: string) {
  await requireAdmin();
  if (sampleMode) return (await sampleProfiles()).find((s) => s.profile.id === id) ?? null;
  return z.guid().safeParse(id).success ? readProfile(id) : null;
}

/** The whole school on one page. */
export async function getOverview(): Promise<SchoolNumbers> {
  await requireAdmin();
  await connection(); // "today" must be fresh
  if (!sampleMode) return readOverview();
  const { sampleRecords } = await import("./sample-class");
  const overview = schoolOverview([{ id: SAMPLE_CLASS, name: "Class 6-A", teacherName: "Miss Ayesha", drafts: 0, toTalk: 0, ...toClassPart(sampleRecords()) }], todayInPakistan());
  return { ...overview, subjects: subjectMarks(sampleRecords().flatMap((r) => results(r).quizzes)) };
}

/** All fees. Only for the school. */
export async function getFees(): Promise<FeesPage> {
  await requireAdmin();
  await connection();
  return { fees: sampleMode ? [] : await readFees(), today: todayInPakistan() };
}

const day = z.iso.date();

/** A report card. Without correct dates it covers the school year until today. Null if there is no such student. */
export async function getReport(id: string, from: unknown, to: unknown) {
  await requireAdmin();
  await connection();
  const today = todayInPakistan();
  const last = day.safeParse(to).data ?? today;
  const first = day.safeParse(from).data ?? yearStart(last);
  if (sampleMode || !z.guid().safeParse(id).success) return null;
  const report = await readReport(id, first, last);
  return report && { ...report, from: first, to: last };
}

/** The attendance of a class in one month, this month if none is given. Null if there is no such class. */
export async function getMonth(id: string, wanted: unknown) {
  await requireAdmin();
  await connection();
  const month = isMonth(wanted) ? wanted : todayInPakistan().slice(0, 7);
  if (sampleMode || !z.guid().safeParse(id).success) return null;
  const page = await readMonth(id, month);
  return page && { ...page, month };
}

export async function getSchoolDetails() {
  await requireAdmin();
  return sampleMode ? NO_DETAILS : readSchoolDetails();
}

/** Notices of the school office, and the classes to choose from. */
export async function getSchoolNotices() {
  const { classes } = await getSchool();
  return { classes: classes.map(({ id, name }) => ({ id, name })), notices: sampleMode ? [] : await readSchoolNotices() };
}

/** The lessons of the logged-in teacher, and the week of the open class. */
export async function getTeacherWeek() {
  const teacher = await requireTeacher();
  return { className: teacher.className, ...(sampleMode ? { lessons: [], timetable: [] } : await readTeacherWeek(teacher)) };
}

/** One class for the school, or null. Then call notFound(). */
export async function getSchoolClass(id: string) {
  await requireAdmin();
  if (sampleMode) {
    const { sampleRecords } = await import("./sample-class");
    return { name: "Class 6-A", teacherName: "Miss Ayesha", room: "", timetable: [], ...toClassPart(id === SAMPLE_CLASS ? sampleRecords() : []) };
  }
  return z.guid().safeParse(id).success ? readSchoolClass(id) : null;
}
