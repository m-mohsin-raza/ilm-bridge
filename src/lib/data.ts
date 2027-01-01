import "server-only";
import { connection } from "next/server";
import { readActivity, type ActivityFilter } from "./activity-data";
import { readQuizzes } from "./quiz-data";
import type { Quiz } from "./quiz";
import { z } from "zod";
import { readExamCards, readExams, readStudentExams, readTeacherExams } from "./exam-data";
import { readLastMove } from "./next-class-data";
import { countAdmissions, readAdmission, readAdmissions } from "./admission-data";
import { readTeacherSlots } from "./meeting-data";
import { readStudentPhoto } from "./student-photo";
import type { Homework } from "./homework";
import { readHomework } from "./homework-data";
import { readClassLeave, type ClassLeave } from "./leave-data";
import type { PracticeSet } from "./practice";
import { readPractice } from "./practice-data";
import { readRemarks } from "./remark-data";
import { YEAR, type Remark } from "./remarks";
import { requireAdmin, requireClassTeacher, requireTeacher, type Teacher } from "./auth";
import { readClassPage, readStudentPage, results, toClassPart, toStudentPage } from "./class-data";
import { messageContext } from "./message-context";
import { listMessages } from "./message-data";
import { readLinkedStudent, readParentPage, toParentPage } from "./parent-data";
import { readFees, readPayment } from "./fee-data";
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
import { closedOn, upcoming, type CalendarEvent } from "./calendar";
import { readCalendar } from "./calendar-data";
import { readEmail, readOwnProfile, readPeople, type OwnProfile } from "./staff-profile-data";
import { sameStudents, type StudentRequest } from "./student-request";
import { readSchoolNotices } from "./school-notices";
import { countStaffLeave, readCovers, readOwnLeave, readStaffDay } from "./staff-day-data";
import { positionLabel } from "./positions";
import { readTeacherWeek } from "./timetable-data";
import { readAllStudents, readProfile, readSchoolClass, toProfile } from "./school-students";
import type { SharePage } from "./share";
import { readNotesLink, readSharePage } from "./share-data";
import type { SchoolStudent } from "./student-profile";
import type { ClassPage, Message, ParentPage, ScanForm, StudentPage } from "./types";

/** How many things wait for the school. */
export type Waiting = { requests: number; staffLeave: number; admissions: number };
const NOTHING_WAITS: Waiting = { requests: 0, staffLeave: 0, admissions: 0 };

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

/** The class teacher's remark for the report card of the year. Call getStudent() first. */
export async function getRemark(studentId: string): Promise<Remark | null> {
  const teacher = await requireTeacher();
  return sampleMode || !teacher.isClassTeacher ? null : ((await readRemarks([studentId], YEAR)).get(studentId) ?? null);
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

/** Homework of the open class, and who did it. */
export async function getHomework(): Promise<{ teacher: Teacher; homework: Homework[] }> {
  const teacher = await requireTeacher();
  await connection(); // "today" must be fresh
  return { teacher, homework: sampleMode ? [] : await readHomework(teacher) };
}

/** Practice questions of the open class, and the topics to choose from. weak: how many students need help, the most first. */
export async function getPractice(): Promise<{ teacher: Teacher; sets: PracticeSet[]; topics: { subject: string; topic: string; weak: number }[] }> {
  const teacher = await requireTeacher();
  const [{ weakestTopics }, { topics }, sets] = await Promise.all([getClassPage(), getScanForm(), sampleMode ? [] : readPractice(teacher)]);
  const weak = weakestTopics.filter((t) => (teacher.subjects as readonly string[]).includes(t.subject)).map(({ subject, topic, students }) => ({ subject, topic, weak: students.length }));
  const others = topics.filter((t) => !weak.some((w) => w.subject === t.subject && w.topic === t.topic)).map((t) => ({ ...t, weak: 0 }));
  return { teacher, sets, topics: [...weak, ...others] };
}

/** Exams of the open class, for the marks and the remarks. */
export async function getTeacherExams() {
  const teacher = await requireTeacher();
  await connection();
  return { teacher, today: todayInPakistan(), ...(sampleMode ? { exams: [], students: [] } : await readTeacherExams(teacher)) };
}

/** Leave that parents asked for. Only the class teacher answers it. */
export async function getLeave(): Promise<{ teacher: Teacher; requests: ClassLeave[] }> {
  const teacher = await requireClassTeacher();
  return { teacher, requests: sampleMode ? [] : await readClassLeave(teacher.classId) };
}

/** The times that the class teacher offers to parents. */
export async function getMeetings() {
  const teacher = await requireClassTeacher();
  await connection();
  return { teacher, today: todayInPakistan(), slots: sampleMode ? [] : await readTeacherSlots(teacher.classId) };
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

/** Admission forms from the public page. */
export async function getAdmissions() {
  await requireAdmin();
  if (sampleMode) return { waiting: [], answered: [], isOpen: false };
  const [forms, school] = await Promise.all([readAdmissions(), readSchoolDetails()]);
  return { ...forms, isOpen: school.isPublic && school.admissionsOpen };
}

/** One waiting admission form, to fill in the form of a new student. */
export async function getAdmission(id: string) {
  await requireAdmin();
  if (sampleMode || !z.guid().safeParse(id).success) return null;
  const form = await readAdmission(id);
  return form?.status === "pending" ? form : null;
}

/** What waits for an answer of the school, for the menu and the dashboard. */
export async function getWaiting(): Promise<Waiting> {
  await requireAdmin();
  if (sampleMode) return NOTHING_WAITS;
  const [requests, staffLeave, admissions] = await Promise.all([countRequests(), countStaffLeave(), countAdmissions()]);
  return { requests, staffLeave, admissions };
}

/** Attendance, leave and substitutes of the staff on one day, today if none is given. */
export async function getStaffDay(wanted: unknown) {
  const school = await getSchool();
  const { events, today } = await getCalendar("school");
  const date = z.iso.date().safeParse(wanted).data ?? today;
  const staff = school.teachers.filter((t) => t.active).map((t) => ({ id: t.id, name: t.name, title: positionLabel(t.position, t.department) }));
  const day = sampleMode ? { statuses: {}, saved: false, lessons: [], requests: [] } : await readStaffDay(date, school);
  return { ...day, staff, date, today, closed: closedOn(events, date) };
}

/** The teacher's own leave requests. */
export async function getOwnLeave() {
  const teacher = await requireTeacher();
  await connection();
  return { requests: sampleMode ? [] : await readOwnLeave(teacher.id), today: todayInPakistan() };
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

/** For the parent: the report card of this year, or the result card of one exam. Call parentAccess() first. Null if there is no such card. */
export async function getParentReport(token: string, examId: unknown) {
  if (sampleMode) return null;
  const student = await readLinkedStudent(token);
  if (!student) return null;
  const { language } = student;
  if (examId === undefined) {
    const to = todayInPakistan();
    const from = yearStart(to);
    const report = await readReport(student.id, from, to);
    return report && { language, exam: null, report, from, to };
  }
  const found = (await readStudentExams(student.id)).find((e) => e.id === examId); // only results that are out
  const exam = found && (await readExamCards(found.id, found.classId, student.id));
  return exam ? { language, exam, report: null } : null;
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

/** Everyone who studies here now, and the last move to the next class. */
export async function getNextClass() {
  const { students, classes } = await getAllStudents();
  return {
    classes: classes.map(({ id, name }) => ({ id, name })),
    students: students.filter((s) => s.status === "active").map(({ id, name, rollNo, classId }) => ({ id, name, rollNo, classId })),
    last: sampleMode ? null : await readLastMove(),
  };
}

/** One student for the school, or null. Then call notFound(). */
export async function getProfile(id: string) {
  await requireAdmin();
  if (sampleMode) return (await sampleProfiles()).find((s) => s.profile.id === id) ?? null;
  return z.guid().safeParse(id).success ? readProfile(id) : null;
}

/** The photo of a student, for the school. */
export async function getStudentPhoto(id: string): Promise<string | null> {
  await requireAdmin();
  return sampleMode || !z.guid().safeParse(id).success ? null : readStudentPhoto(id);
}

/** Everything on the leaving certificate. Null if there is no such student. */
export async function getCertificate(id: string) {
  const [found, photo, school, { fees, today }] = await Promise.all([getProfile(id), getStudentPhoto(id), getSchoolDetails(), getFees()]);
  return found && { profile: found.profile, photo, school, today, unpaid: fees.filter((f) => f.studentId === id && !f.paidOn).reduce((sum, f) => sum + f.left, 0) };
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

/** All exams with their date sheets, and the classes. Only for the school. */
export async function getExams() {
  const { classes } = await getSchool();
  await connection();
  return { exams: sampleMode ? [] : await readExams(), classes: classes.map(({ id, name, students, taught }) => ({ id, name, students, taught })), today: todayInPakistan() };
}

/** The result cards of one class, or null. */
export async function getExamCards(examId: string, classId: string) {
  await requireAdmin();
  const ids = z.tuple([z.guid(), z.guid()]).safeParse([examId, classId]);
  return sampleMode || !ids.success ? null : readExamCards(examId, classId);
}

/** All fees. Only for the school. */
export async function getFees(): Promise<FeesPage> {
  await requireAdmin();
  await connection();
  return { fees: sampleMode ? [] : await readFees(), today: todayInPakistan() };
}

/** One fee receipt to print, or null. */
export async function getReceipt(id: string) {
  await requireAdmin();
  if (sampleMode || !z.guid().safeParse(id).success) return null;
  const [payment, school] = await Promise.all([readPayment(id), readSchoolDetails()]);
  return payment && { payment, school };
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
  await connection(); // "today" must be fresh
  if (sampleMode) return { className: teacher.className, lessons: [], timetable: [], covers: [] };
  const [week, covers] = await Promise.all([readTeacherWeek(teacher), readCovers(teacher.id, todayInPakistan())]);
  return { className: teacher.className, ...week, covers };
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
