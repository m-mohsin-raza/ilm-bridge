// Checks the calculations against the made-up class and some tricky cases.
// Needs no keys, internet or database. Run: npm run test:numbers

import assert from "node:assert/strict";
import { attendancePercent, attendanceTrend, classResults, percent, shortName, studentResults, studentStatus, subjectMarks, topicResults, weeklyMarks, type Quiz } from "../src/lib/calculate";
import { classFindings } from "../src/lib/findings";
import { feeForm, feeReminder } from "../src/lib/fees";
import { schoolOverview } from "../src/lib/overview";
import { toClassPart, toStudentPage } from "../src/lib/class-data";
import { sampleRecords } from "../src/lib/sample-class";
import type { Attendance, Day } from "../src/lib/types";

let count = 0;
function check(name: string, run: () => void) {
  run();
  count += 1;
  console.log(`ok  ${name}`);
}

const quiz = (topic: string, obtained: number, total = 10, subject = "Maths", date = "2026-12-01"): Quiz => ({
  title: "Quiz", subject, topic, obtained, total, date,
});
const days = (text: string): Day[] =>
  [...text].map((c, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    status: ({ P: "present", A: "absent", L: "leave" } as Record<string, Attendance>)[c],
  }));

const page = toClassPart(sampleRecords());
const student = (name: string) => page.students.find((s) => s.name === name)!;

check("class: last day and students present", () => {
  assert.equal(page.students.length, 20);
  assert.equal(page.lastDate, "2026-12-18");
  assert.equal(page.presentCount, 18);
});
check("class: students who need help come first", () => {
  assert.deepEqual(page.students.slice(0, 5).map((s) => `${s.name} ${s.status}`), [
    "Ahmed Bilal at_risk", "Ali Hassan needs_help", "Saad Qureshi needs_help", "Hamza Tariq needs_help", "Daniyal Malik needs_help",
  ]);
  assert.ok(page.students.slice(5).every((s) => s.status === "on_track"));
});
check("class: averages match the design", () => {
  const want = { "Ahmed Bilal": 56, "Ali Hassan": 65, "Saad Qureshi": 62, "Hamza Tariq": 65, "Iqra Butt": 66, "Maryam Iqbal": 68, "Usman Ghani": 70 };
  for (const [name, average] of Object.entries(want)) assert.equal(student(name).average, average, name);
});
check("class: weakest topics match the design", () => {
  assert.deepEqual(page.weakestTopics.map((t) => `${t.topic}: ${t.students.join(", ")}`), [
    "Fractions: Ali, Saad", "Tenses: Hamza, Daniyal", "Matter: Ahmed", "Geometry: Ahmed", "Comprehension: Ahmed",
  ]);
});
check("student: Ali's page matches the design", () => {
  const ali = toStudentPage(sampleRecords()[0]);
  assert.deepEqual(ali.topics.map((t) => `${t.topic} ${t.subject} ${t.percent}`), [
    "Fractions Maths 30", "Plants Science 60", "Decimals Maths 60", "Matter Science 70", "Comprehension Urdu 70",
    "Tenses English 75", "Grammar Urdu 80", "Comprehension English 80", "Geometry Maths 80",
  ]);
  assert.equal(ali.days.length, 25);
  assert.equal(ali.days.filter((d) => d.status === "present").length, 22);
  assert.deepEqual(ali.quizzes.filter((q) => q.topic === "Fractions").map((q) => q.obtained), [3, 3]);
});
check("topic: uses total marks, not the average of percents", () => {
  assert.equal(topicResults([quiz("Fractions", 10, 10), quiz("Fractions", 10, 40)])[0].percent, 40);
});
check("topic: same name in two subjects stays separate, small typing differences do not", () => {
  assert.equal(topicResults([quiz("Comprehension", 5, 10, "Urdu"), quiz("Comprehension", 9, 10, "English")]).length, 2);
  assert.equal(topicResults([quiz("Fractions", 5), quiz(" fractions ", 9)]).length, 1);
});
check("status: exactly 50% and exactly 75% are fine", () => {
  const topic = (p: number) => [{ subject: "Maths", topic: "X", percent: p }];
  assert.equal(studentStatus(75, topic(50)), "on_track");
  assert.equal(studentStatus(74, topic(50)), "needs_help");
  assert.equal(studentStatus(75, topic(49)), "needs_help");
  assert.equal(studentStatus(74, topic(49)), "at_risk");
});
check("attendance: leave is not present, and only the last 25 days count", () => {
  assert.equal(attendancePercent(days("PPAL")), 50);
  const result = studentResults({ days: days("A".repeat(10) + "P".repeat(25)), quizzes: [] });
  assert.equal(result.days.length, 25);
  assert.equal(result.attendancePercent, 100);
});
check("no records: shows nothing instead of 0%", () => {
  const empty = studentResults({ days: [], quizzes: [] });
  assert.deepEqual([empty.average, empty.attendancePercent, empty.status], [null, null, "on_track"]);
  assert.equal(percent(5, 0), null);
  assert.deepEqual(classResults([]), { lastDate: null, presentCount: 0, students: [], weakestTopics: [] });
});
check("a real zero is 0%, not missing", () => {
  const zero = studentResults({ days: days("P"), quizzes: [quiz("Fractions", 0)] });
  assert.deepEqual([zero.average, zero.status], [0, "needs_help"]);
});
check("two students with the same first name are shown by full name", () => {
  const make = (id: string, name: string, rollNo: number) => ({ id, name, rollNo, ...studentResults({ days: [], quizzes: [quiz("Fractions", 2)] }) });
  assert.deepEqual(classResults([make("1", "Ali Hassan", 1), make("2", "Ali Raza", 2), make("3", "Saad Q", 3)]).weakestTopics[0].students, ["Ali Hassan", "Ali Raza", "Saad"]);
});
check("Muhammad, Syed or Abdul alone is not a clear name, so the full name is used", () => {
  const names = ["Ali Hassan", "Muhammad Ali", "Mohammad Umar", "M. Saad", "Syeda Hira", "Abdul Rehman", "Maryam Iqbal", "Mahnoor Abbasi"];
  assert.deepEqual(names.map(shortName), ["Ali", "Muhammad Ali", "Mohammad Umar", "M. Saad", "Syeda Hira", "Abdul Rehman", "Maryam", "Mahnoor"]);
});

const child = (id: string, attendance: string, ...quizzes: Quiz[]) => ({ id, ...studentResults({ days: days(attendance), quizzes }) });
const fell = (id: string, from: number, to: number) => child(id, "P", quiz("Fractions", from), quiz("Decimals", to, 10, "Maths", "2026-12-20"));
const reasons = (students: ReturnType<typeof child>[], today = "2026-12-26") => {
  const { byStudent, aboutClass } = classFindings(students, today);
  return { byStudent: Object.fromEntries([...byStudent].map(([id, f]) => [id, f.map((x) => x.text)])), aboutClass: aboutClass.map((f) => f.text) };
};
check("weekly check: 3 absences in the last 10 school days, not 2, not leave, not long ago", () => {
  const all = [child("a", "PPAPAPPPPA"), child("b", "PPAPPPPPPA"), child("c", "LLLPPPPPPP"), child("d", "AAAPPPPPPPPPP")];
  assert.deepEqual(reasons(all, "2026-01-20").byStudent, { a: ["Absent 3 of the last 10 school days"] });
  assert.deepEqual(reasons(all, "2026-03-20").byStudent, {});
});
check("weekly check: marks that fell by 25 points or more in one subject", () => {
  assert.deepEqual(reasons([fell("a", 8, 5), fell("b", 8, 6), child("c", "P", quiz("Fractions", 1))]).byStudent, {
    a: ["Maths marks fell from 80% to 50% in the last quiz (Decimals)"],
  });
});
check("weekly check: a hard quiz is about the class, not about every child", () => {
  const all = [fell("a", 8, 5), fell("b", 7, 4), fell("c", 9, 6), fell("d", 6, 3), fell("e", 9, 2), fell("f", 5, 5)];
  assert.deepEqual(reasons(all), {
    byStudent: { e: ["Maths marks fell from 90% to 20% in the last quiz (Decimals)"] },
    aboutClass: ["Most of the class got lower marks in the last Maths quiz (Decimals, 20 December)"],
  });
});

check("overview: every student counts the same, and only today's attendance is today", () => {
  const pupil = (id: string, attendance: string, ...quizzes: Quiz[]) => ({ ...child(id, attendance, ...quizzes), name: id, rollNo: 1 });
  const room = (id: string, students: ReturnType<typeof pupil>[]) => ({ id, name: id, teacherName: null, drafts: 1, toTalk: 0, ...classResults(students) });
  const big = room("A", [pupil("a", "PP", quiz("Fractions", 8)), pupil("b", "PA", quiz("Fractions", 2)), pupil("c", "PP")]);
  const small = room("B", [pupil("d", "P", quiz("Fractions", 2))]);
  const day2 = big.lastDate!;
  const all = schoolOverview([big, small, room("C", [])], day2);
  assert.equal(all.students, 4);
  assert.deepEqual(all.today, { present: 2, marked: 3, classesMarked: 1 });
  assert.equal(all.average, 40); // 80, 20 and 20. No marks is not 0.
  assert.deepEqual(all.classes.map((c) => c.average), [50, 20, null]);
  assert.deepEqual(all.atRisk.map((s) => s.id), ["b"]);
  assert.deepEqual(all.weakTopics, [{ topic: "Fractions", subject: "Maths", students: 2, classes: ["A", "B"] }]);
  assert.equal(all.helpList.length, all.needHelp);
  assert.equal(all.helpList[0].id, "b"); // at risk comes first
  assert.equal(schoolOverview([], day2).average, null);
});
check("fees: the form accepts 3,000 and refuses 0, minus, halves and wrong dates", () => {
  const form = { classId: "", studentId: "", title: " January  fee ", amount: "3,000", dueDate: "2027-01-10" };
  const good = feeForm.parse(form);
  assert.deepEqual([good.title, good.amount], ["January fee", 3000]);
  for (const wrong of [{ amount: "0" }, { amount: "-5" }, { amount: "99.5" }, { amount: "" }, { dueDate: "" }, { dueDate: "2027-02-30" }, { title: " " }, { classId: "x" }]) {
    assert.equal(feeForm.safeParse({ ...form, ...wrong }).success, false, JSON.stringify(wrong));
  }
});
check("fees: the reminder is in the parent's language and knows if the date has passed", () => {
  const fee = { title: "January fee", amount: 3000, dueDate: "2027-01-10", studentName: "Ali Hassan" };
  assert.match(feeReminder(fee, "en", "2027-01-10"), /January fee for Ali is not paid yet[^]*Rs 3,000\nPlease pay by 10 January\./);
  assert.match(feeReminder(fee, "en", "2027-01-11"), /It was due on 10 January/);
  assert.match(feeReminder(fee, "ur", "2027-01-11"), /3,000 روپے[^]*گزر چکی ہے: اتوار 10 جنوری/);
});
check("charts: attendance by day, marks by subject and by week", () => {
  const trend = attendanceTrend([{ days: days("PPA") }, { days: days("PA") }, { days: days("PP") }, { days: days("PP") }]);
  assert.deepEqual(trend.map((d) => [d.date, d.percent, d.marked]), [["2026-01-01", 100, 4], ["2026-01-02", 75, 4]]); // the third day has one student only
  assert.deepEqual(attendanceTrend([]), []);
  assert.deepEqual(subjectMarks([quiz("A", 5), quiz("B", 10), quiz("C", 9, 10, "Urdu")]), [{ subject: "Urdu", percent: 90 }, { subject: "Maths", percent: 75 }]);
  // Sunday belongs to the week before.
  assert.deepEqual(weeklyMarks([quiz("A", 8, 10, "Maths", "2026-12-07"), quiz("A", 4, 10, "Maths", "2026-12-06"), quiz("B", 6, 10, "Urdu", "2026-12-01")]), [{ date: "2026-11-30", percent: 50, quizzes: 2 }, { date: "2026-12-07", percent: 80, quizzes: 1 }]);
});

console.log(`\nAll ${count} checks passed.`);
