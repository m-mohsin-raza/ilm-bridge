// Checks the school's rules: class details, timetable, student lists, report card and monthly attendance.
// Needs no keys, internet or database. Run: npm run test:school
import { some } from "../src/lib/activity";
import { quizChanges, quizForm } from "../src/lib/quiz";
import { closedOn, eventForm, eventsOn, monthWeeks, moveMonth, upcoming, type CalendarEvent } from "../src/lib/calendar";
import { NO_DETAILS, schoolDetails } from "../src/lib/school-details";
import { checkRequest, sameStudents, type RequestForm } from "../src/lib/student-request";
import { admissionForm, EMPTY_ADMISSION } from "../src/lib/admission";
import { openLessons, type CoverClass } from "../src/lib/cover";
import { dateSheet, examForm, examMarks, examResult, showMark } from "../src/lib/exams";
import { discountForm, feeBalance, paymentForm } from "../src/lib/fees";
import { homeworkForm } from "../src/lib/homework";
import { leaveDays, leaveForm } from "../src/lib/leave";
import { isOver, meetingForm } from "../src/lib/meetings";
import { FINISHED, KEEP, planMoves, suggestChoices } from "../src/lib/next-class";
import { practiceQuestions } from "../src/lib/practice";
import { todayInPakistan } from "../src/lib/register";
import assert from "node:assert/strict";
import { roleOf, type Position } from "../src/lib/positions";
import { staffRows } from "../src/lib/staff";
import { toCsv } from "../src/lib/csv";
import { countDays, gradeOf, monthEnds, monthTable, reportResults, yearStart } from "../src/lib/report";
import { classDetails, className, NO_TEACHERS, splitName, type ClassDetails, type SchoolTeacher } from "../src/lib/school";
import type { Subject } from "../src/lib/subjects";
import { EMPTY_DRAFT, fillRolls, findStudents, LIST_HEADINGS, newStudentRow, rowProblems, toDay, toDraft } from "../src/lib/student-list";
import { clashes, emptyPeriod, lessonsOf, showTime, timetableForm, toTimetable, usualDay, type Period } from "../src/lib/timetable";

let count = 0;
function check(name: string, run: () => void) {
  run();
  count += 1;
  console.log(`ok  ${name}`);
}

const A = "00000000-0000-4000-8000-00000000000a";
const maths = (start: string): Period => ({ ...emptyPeriod(start), subjects: ["Maths", null, null, null, null, null] });
const form: ClassDetails = { grade: "6", section: "B", room: " 12 ", taught: ["Science", "Maths"], classTeacher: null, subjects: { ...NO_TEACHERS, Maths: A, Urdu: A }, timetable: [{ ...maths("08:00"), subjects: ["Maths", "Urdu", null, null, null, null] }] };

check("class names go both ways", () => {
  for (const name of ["Class 6-A", "Class 10-F", "KG-B", "Nursery-A"]) assert.equal(className(splitName(name)), name);
});
check("a subject that is not taught loses its teacher and lessons", () => {
  const c = classDetails.parse(form);
  assert.deepEqual([c.name, c.room, c.taught, c.subjects.Maths, c.subjects.Urdu, c.timetable[0].subjects.slice(0, 2)], ["Class 6-B", "12", ["Maths", "Science"], A, null, ["Maths", null]]);
  assert.equal(classDetails.safeParse({ ...form, taught: [] }).success, false);
});
check("timetable: usual day is correct, wrong times are refused", () => {
  assert.equal(timetableForm.safeParse(usualDay()).success, true);
  assert.equal(timetableForm.safeParse([{ ...maths("09:00"), end: "08:30" }]).success, false);
  assert.equal(timetableForm.safeParse([maths("08:00"), maths("08:20")]).success, false);
  assert.deepEqual(toTimetable("broken"), []);
  assert.deepEqual([showTime("00:05"), showTime("12:00"), showTime("14:05")], ["12:05 AM", "12:00 PM", "2:05 PM"]);
});
check("timetable: a teacher in two classes at once is found", () => {
  const mine = { name: "Class 6-A", subjects: { Maths: A }, timetable: [maths("08:00")] };
  const at = (start: string) => ({ name: "Class 6-B", subjects: { Maths: A }, timetable: [maths(start)] });
  assert.equal(clashes(mine, [at("08:30")])[0].className, "Class 6-B");
  assert.equal(clashes(mine, [at("08:40")]).length, 0);
  assert.deepEqual(lessonsOf(A, [at("09:00"), mine]).map((l) => l.start), ["08:00", "09:00"]);
});
check("student list: title rows, other headings, numbers and dates are read", () => {
  const found = findStudents([["Green Valley School"], ["Sr", "R.No", "Student Name", "Father's Name", "Contact No", "DOB", "Gender"], [1, "05", "Ali  Hassan", "Imran Khan", 3001234567, "5/3/2015", "M"], [2, null, "Sara Khan", null, null, new Date("2014-12-01T00:00:00Z"), "Girl"], [null, null, "Total 2"], [null, null, null]])!;
  assert.equal(found.length, 2);
  assert.deepEqual(found[0], { ...EMPTY_DRAFT, rollNo: "5", name: "Ali Hassan", parentName: "Imran Khan", parentPhone: "0300 1234567", dateOfBirth: "2015-03-05", gender: "boy" });
  assert.deepEqual([found[1].dateOfBirth, found[1].gender], ["2014-12-01", "girl"]);
  assert.equal(findStudents([["a", "b"], [1, 2]]), null);
});
check("student list: our own empty sheet is understood", () => {
  const [draft] = findStudents([LIST_HEADINGS, ["1", "Ali", "Imran", "0300 1234567", "A-9", "2015-01-02", "boy", "Street 4"]])!;
  assert.deepEqual(draft, { rollNo: "1", name: "Ali", parentName: "Imran", parentPhone: "0300 1234567", admissionNo: "A-9", dateOfBirth: "2015-01-02", gender: "boy", address: "Street 4" });
});
check("student list: impossible and future dates are left empty", () => {
  assert.deepEqual(["31/2/2015", "2999-01-01", "2015", "13/13/2015"].map(toDay), ["", "", "", ""]);
});
check("student list: missing roll numbers are filled around the used ones", () => {
  const rows = fillRolls(["", "2", ""].map((rollNo) => ({ ...EMPTY_DRAFT, rollNo })), [1]);
  assert.deepEqual(rows.map((r) => r.rollNo), ["3", "2", "4"]);
});
check("student list: wrong rows are named, a missing parent is allowed", () => {
  const row = (part: object) => ({ ...EMPTY_DRAFT, name: "Ali Hassan", ...part });
  const problems = rowProblems([row({ rollNo: "1" }), row({ rollNo: "2" }), row({ rollNo: "2" }), row({ rollNo: "3", parentPhone: "123" }), row({ rollNo: "4", name: "" }), row({ rollNo: "9" })], new Map([[9, "Sara"]]));
  assert.equal(problems[0], null);
  assert.match(problems[1]!, /twice/);
  assert.match(problems[3]!, /mobile number/);
  assert.ok(problems[4]);
  assert.match(problems[5]!, /already Sara/);
  assert.equal(newStudentRow.parse(row({ rollNo: "1" })).parentPhone, null);
  assert.equal(toDraft({ name: "A", gender: "unknown" }).gender, "");
});
check("report card: marks are added, not averaged, and graded", () => {
  const { subjects, total } = reportResults([{ subject: "Maths", obtained: 4.1, total: 10 }, { subject: "Maths", obtained: 18.2, total: 20 }, { subject: "English", obtained: 8, total: 10 }]);
  assert.deepEqual(subjects.map((s) => [s.subject, s.obtained, s.total, s.percent, s.grade]), [["English", 8, 10, 80, "A+"], ["Maths", 22.3, 30, 74, "A"]]);
  assert.equal(total?.percent, 76);
  assert.equal(reportResults([]).total, null);
  assert.deepEqual([39, 40, 79].map(gradeOf), ["F", "D", "A"]);
});
check("school year and months", () => {
  assert.deepEqual([yearStart("2026-12-27"), yearStart("2027-03-31"), yearStart("2027-04-01")], ["2026-04-01", "2026-04-01", "2027-04-01"]);
  assert.deepEqual([monthEnds("2028-02").to, monthEnds("2026-12").to], ["2028-02-29", "2026-12-31"]);
});
check("monthly attendance: only this month, with totals", () => {
  const days = [{ date: "2026-11-30", status: "absent" as const }, { date: "2026-12-01", status: "present" as const }, { date: "2026-12-02", status: "leave" as const }];
  const { dates, rows } = monthTable([{ id: "1", rollNo: 1, name: "Ali", days }, { id: "2", rollNo: 2, name: "Sara", days: [] }], "2026-12");
  assert.deepEqual(dates, ["2026-12-01", "2026-12-02"]);
  assert.deepEqual([rows[0].cells, rows[0].count.percent, rows[1].cells, rows[1].count.percent], [["present", "leave"], 50, [null, null], null]);
  assert.equal(countDays([]).percent, null);
});
check("Excel download: quotes are kept and formulas are made harmless", () => {
  assert.equal(toCsv([["=1+1", 'Ali "A"', "+92 300", -5]]), "\uFEFF\"'=1+1\",\"Ali \"\"A\"\"\",\"+92 300\",\"-5\"\r\n");
});
check("staff: the principal first, interns last, with their jobs and lessons", () => {
  const person = (id: string, name: string, position: Position): SchoolTeacher => ({ id, name, position, email: "", phone: "", department: position === "hod" ? "Sciences" : "", responsibilities: "", qualification: "", experience: "", joiningDate: "", dateOfBirth: "", address: "", emergencyPhone: "", active: true, photo: null });
  const period = { start: "08:00", end: "08:40", isBreak: false, subjects: ["Maths", "Maths", null, null, null, null] as (Subject | null)[] };
  const rows = staffRows({
    classes: [{ id: "c", name: "Class 6-A", students: 3, classTeacher: "2", subjects: { ...NO_TEACHERS, Maths: "3" }, room: "", taught: ["Maths"], timetable: [period] }],
    teachers: [person("3", "Zoya", "intern"), person("2", "Nadia", "hod"), person("1", "Shaheen", "principal")],
  });
  assert.deepEqual(rows.map((r) => [r.name, r.title, r.jobs, r.lessons]), [
    ["Shaheen", "Principal", [], 0], ["Nadia", "Head of department, Sciences", ["Class teacher of Class 6-A"], 0], ["Zoya", "Intern", ["Maths in Class 6-A"], 2],
  ]);
  assert.deepEqual([roleOf("vice_principal"), roleOf("hod"), roleOf("intern")], ["admin", "teacher", "teacher"]);
});
check("calendar: weeks start on Monday and months move over the new year", () => {
  assert.deepEqual([moveMonth("2026-12", 1), moveMonth("2027-01", -1)], ["2027-01", "2026-12"]);
  const weeks = monthWeeks("2027-02"); // starts on a Monday and has 28 days
  assert.deepEqual([weeks.length, weeks[0][0], weeks[3][6]], [4, "2027-02-01", "2027-02-28"]);
  assert.deepEqual(monthWeeks("2026-12")[0].slice(0, 2), [null, "2026-12-01"]);
});
check("calendar: one day if the last day is empty, and never backwards", () => {
  const form = { title: " Eid ", kind: "holiday", from: "2027-03-10", to: "", note: "", forParents: true };
  assert.deepEqual(eventForm.parse(form), { title: "Eid", kind: "holiday", from: "2027-03-10", to: "2027-03-10", note: "", forParents: true });
  for (const wrong of [{ ...form, to: "2027-03-09" }, { ...form, to: "soon" }, { ...form, from: "" }, { ...form, title: "" }]) assert.equal(eventForm.safeParse(wrong).success, false);
});
check("calendar: what is on now and what comes next", () => {
  const e = (id: string, from: string, to: string): CalendarEvent => ({ id, title: id, kind: "event", from, to, note: "", forParents: true });
  const events = [e("past", "2026-12-01", "2026-12-02"), e("later", "2027-02-01", "2027-02-01"), e("now", "2026-12-20", "2027-01-05")];
  assert.deepEqual(upcoming(events, "2026-12-29", 5).map((x) => x.id), ["now", "later"]);
  assert.deepEqual(eventsOn(events, "2027-01-05").map((x) => x.id), ["now"]);
});
check("calendar: no school on Sundays and holidays, but there is on exam days", () => {
  const events = [{ kind: "holiday" as const, title: "Winter holidays", from: "2026-12-24", to: "2027-01-03" }, { kind: "exam" as const, title: "Mid-term", from: "2027-01-11", to: "2027-01-15" }];
  assert.deepEqual(["2026-12-29", "2026-12-27", "2027-01-10", "2027-01-11", "2027-01-04"].map((d) => closedOn(events, d)), ["Winter holidays", "Winter holidays", "Sunday", null, null]);
});
check("quiz: a mark cannot be higher than the total, and an empty box means no mark", () => {
  const [ali, sara] = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
  const form = { topic: " Fractions ", date: "2026-12-22", total: "10", marks: { [ali]: "4", [sara]: " " } };
  assert.deepEqual(quizForm.parse(form), { topic: "Fractions", date: "2026-12-22", total: 10, marks: { [ali]: 4, [sara]: null } });
  for (const wrong of [{ ...form, total: "3" }, { ...form, total: "0" }, { ...form, total: "ten" }, { ...form, topic: "" }, { ...form, date: "2100-01-01" }, { ...form, marks: { [ali]: "-1" } }, { ...form, marks: { [ali]: "" } }]) assert.equal(quizForm.safeParse(wrong).success, false, JSON.stringify(wrong));
  const old = { topic: "Fractions", date: "2026-12-22", total: 20, marks: [{ studentId: ali, rollNo: 1, name: "Ali", obtained: 6 }, { studentId: sara, rollNo: 2, name: "Sara", obtained: null }] };
  assert.deepEqual(quizChanges(old, quizForm.parse(form)), ["total 20 to 10", "Ali 6 to 4"]);
});
check("activity record: long lists of names are cut", () => {
  assert.deepEqual([some([]), some(["A"]), some(["A", "B", "C"]), some(["A", "B", "C", "D", "E", "F", "G"])], ["", "A", "A, B and C", "A, B, C, D, E and 2 more"]);
});
check("student request: a new admission needs the admission number and the parent", () => {
  const form: RequestForm = { classId: "00000000-0000-4000-8000-000000000001", reason: "not_in_list", name: "Sara Khan", parentName: "", parentPhone: "", rollNo: "", admissionNo: "", gender: "", dateOfBirth: "", note: "" };
  const checked = checkRequest(form);
  assert.deepEqual(checked.ok ? [] : Object.keys(checked.errors), ["admissionNo", "parentName", "parentPhone"]);
  assert.equal(checkRequest({ ...form, admissionNo: "A-12", parentName: "Imran", parentPhone: "0300 0000001" }).ok, true);
  assert.equal(checkRequest({ ...form, reason: "struck_off" }).ok, true);
  assert.equal(checkRequest({ ...form, reason: "take_off" }).ok, false);
  assert.equal(checkRequest({ ...form, reason: "other", note: "Wrong spelling" }).ok, true);
});
check("student request: finds the same child by name or admission number", () => {
  const s = (name: string, admissionNo: string) => ({ name, admissionNo, className: "", classId: "", status: "left" as const });
  const all = [s("Ali Hassan", ""), s("Sara", "A-12"), s("Bilal", "")];
  assert.deepEqual(sameStudents({ name: "ali  hassan", admissionNo: "" }, all), [all[0]]);
  assert.deepEqual(sameStudents({ name: "Someone", admissionNo: "a 12" }, all), [all[1]]);
});
check("school profile: only real web addresses, and no manager without a name", () => {
  const form = { ...NO_DETAILS, name: "Green Valley" };
  assert.equal(schoolDetails.parse({ ...form, website: "www.school.edu.pk" }).website, "https://www.school.edu.pk/");
  for (const website of ["javascript:alert(1)", "data:text/html,x", "school", "https://a:b@school.pk"]) assert.equal(schoolDetails.safeParse({ ...form, website }).success, false, website);
  assert.deepEqual(schoolDetails.parse({ ...form, managers: [{ name: "", role: "" }, { name: "Mrs Khalid", role: "Owner" }] }).managers, [{ name: "Mrs Khalid", role: "Owner" }]);
  assert.equal(schoolDetails.safeParse({ ...form, managers: [{ name: "", role: "Owner" }] }).success, false);
});
const today = todayInPakistan();
const inDays = (n: number) => new Date(Date.parse(today) + n * 86_400_000).toISOString().slice(0, 10);

check("next class: the same section first, and the last class finishes", () => {
  const classes = [{ id: "5a", name: "Class 5-A" }, { id: "5b", name: "Class 5-B" }, { id: "6a", name: "Class 6-A" }, { id: "8a", name: "Class 8-A" }, { id: "10a", name: "Class 10-A" }];
  assert.deepEqual(suggestChoices(classes), { "5a": "6a", "5b": "6a", "6a": KEEP, "8a": KEEP, "10a": FINISHED });
});
check("next class: nobody shares a roll number, and repeaters keep theirs", () => {
  const s = (id: string, classId: string, rollNo: number) => ({ id, name: id, classId, rollNo });
  const students = [s("a", "5", 1), s("b", "5", 2), s("c", "6", 1), s("d", "6", 2), s("x", "5b", 1)];
  const rows = planMoves(students, { "5": "6", "5b": "6", "6": FINISHED }, ["d"]);
  const row = (id: string) => rows.find((r) => r.id === id)!;
  assert.deepEqual([row("c").result, row("d").result, row("d").roll, row("a").roll], ["finished", "stayed", 2, 1]);
  const inSix = rows.filter((r) => r.to === "6" && r.result !== "finished").map((r) => r.roll);
  assert.deepEqual([...inSix].sort(), [1, 2, 3, 4]);
  assert.equal(planMoves(students, { "5": KEEP }, []).length, 0);
});
check("exams: date sheet stays inside the exam, without two papers at once", () => {
  assert.equal(examForm.safeParse({ name: "Mid-term", from: "2027-02-10", to: "2027-02-01" }).success, false);
  const sheet = dateSheet({ from: "2027-02-01", to: "2027-02-10" });
  const paper = { subject: "Maths", date: "2027-02-02", start: "09:00", total: "50" };
  assert.equal(sheet.safeParse([paper, { ...paper, subject: "Urdu", date: "2027-02-03" }]).success, true);
  for (const wrong of [{ ...paper, date: "2027-03-01" }, { ...paper, total: "0" }, { ...paper, start: "25:00" }]) assert.equal(sheet.safeParse([wrong]).success, false);
  assert.equal(sheet.safeParse([paper, { ...paper, subject: "Urdu" }]).success, false);
  assert.equal(sheet.safeParse([paper, { ...paper, date: "2027-02-05" }]).success, false);
});
check("exams: absent is 0, a missing mark is left out, and no mark is above the total", () => {
  const marks = examMarks(50);
  assert.deepEqual(marks.parse({ [A]: " a " }), { [A]: { obtained: null, absent: true } });
  for (const wrong of ["51", "-1", "x"]) assert.equal(marks.safeParse({ [A]: wrong }).success, false, wrong);
  assert.equal(showMark({ obtained: null, absent: true }), "A");
  const result = examResult([{ subject: "Maths", total: 50, mark: { obtained: 40, absent: false } }, { subject: "Urdu", total: 50, mark: { obtained: null, absent: true } }, { subject: "Science", total: 50, mark: null }]);
  assert.deepEqual([result.total?.percent, result.missing], [40, 1]);
});
check("fees: what is left after a discount and payments, and a cancelled payment does not count", () => {
  const left = (payments: { amount: number; cancelled: boolean }[]) => feeBalance({ amount: 3000, discount: 500, paid_on: null }, payments).left;
  assert.deepEqual([left([]), left([{ amount: 1000, cancelled: false }, { amount: 700, cancelled: true }])], [2500, 1500]);
  assert.equal(paymentForm.safeParse({ amount: "0", paidOn: today, method: "cash" }).success, false);
  assert.equal(paymentForm.safeParse({ amount: "10.5", paidOn: today, method: "cash" }).success, false);
  assert.equal(paymentForm.safeParse({ amount: "100", paidOn: inDays(3), method: "cash" }).success, false);
  assert.equal(discountForm.safeParse({ amount: "-5", note: "" }).success, false);
});
check("staff: only free teachers can take a lesson of somebody who is away", () => {
  const lesson = (start: string, end: string, subject: Subject): Period => ({ ...emptyPeriod(start), end, subjects: [subject, null, null, null, null, null] });
  const klass = (id: string, name: string, timetable: Period[], teachers: Partial<Record<Subject, string>>) => ({ id, name, timetable, subjects: { ...NO_TEACHERS, ...teachers } }) as unknown as CoverClass;
  const classes = [klass("1", "Class 6-A", [lesson("08:00", "08:40", "Maths")], { Maths: "away" }), klass("2", "Class 7-A", [lesson("08:20", "09:00", "Urdu")], { Urdu: "busy" })];
  const open = openLessons("2027-02-01", ["away"], ["away", "busy", "free"], classes, []); // a Monday
  assert.deepEqual(open.map((l) => [l.className, l.subject, l.free]), [["Class 6-A", "Maths", ["free"]]]);
  assert.deepEqual(openLessons("2027-02-02", ["away"], ["free"], classes, []), []);
});
check("leave: one day if the last day is empty, without Sundays, and not for months", () => {
  const form = { from: inDays(1), to: "", reason: "Fever" };
  assert.equal(leaveForm.parse(form).to, form.from);
  for (const wrong of [{ ...form, reason: " " }, { ...form, to: inDays(-1) }, { ...form, to: inDays(60) }]) assert.equal(leaveForm.safeParse(wrong).success, false);
  assert.ok(leaveDays("2027-02-06", "2027-02-08").includes("2027-02-08"));
});
check("homework and practice: empty text is refused, and there are always 5 questions", () => {
  assert.equal(homeworkForm.safeParse({ subject: "Maths", task: " ", dueDate: inDays(1) }).success, false);
  const five = Array.from({ length: 5 }, () => ({ question: "1 + 1?", answer: "2" }));
  assert.deepEqual([practiceQuestions.safeParse(five).success, practiceQuestions.safeParse(five.slice(1)).success], [true, false]);
});
check("admission form: needs the child, the class and a mobile number", () => {
  const good = { ...EMPTY_ADMISSION, studentName: "Hina Aslam", gender: "girl", dateOfBirth: "2016-04-05", classWanted: "5", parentName: "Aslam Khan", relation: "father", parentPhone: "0300 0000009" };
  assert.equal(admissionForm.parse(good).parentPhone, "923000000009");
  for (const wrong of [{ studentName: "" }, { classWanted: "15" }, { parentPhone: "123" }, { dateOfBirth: inDays(5) }, { gender: "" }]) assert.equal(admissionForm.safeParse({ ...good, ...wrong }).success, false, JSON.stringify(wrong));
});
check("meetings: the time is cut into short meetings, and old ones are over", () => {
  const form = { date: inDays(1), from: "13:30", to: "14:05", minutes: "10" };
  assert.deepEqual(meetingForm.parse(form).map((s) => `${s.start}-${s.end}`), ["13:30-13:40", "13:40-13:50", "13:50-14:00"]);
  for (const wrong of [{ ...form, to: "13:00" }, { ...form, date: inDays(-1) }, { ...form, from: "00:00", to: "23:00", minutes: "5" }]) assert.equal(meetingForm.safeParse(wrong).success, false);
  const slot = { date: "2027-02-01", start: "13:30" };
  assert.deepEqual([isOver(slot, "2027-02-01", "13:30"), isOver(slot, "2027-02-01", "13:29"), isOver(slot, "2027-02-02", "08:00")], [true, false, true]);
});
console.log(`${count} checks passed`);
