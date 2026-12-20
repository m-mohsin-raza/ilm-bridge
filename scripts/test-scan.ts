// Checks the rules for register photos: what is accepted, and what the teacher must check.
// Needs no keys, internet or database. Run: npm run test:scan

import { checkStudent, mobileNumber } from "../src/lib/new-student";
import assert from "node:assert/strict";
import { checkRows, closestPair, combineReadings, shouldReadAgain, scanDetails, todayInPakistan, toScanRows, type Reading } from "../src/lib/register";
import type { ScanDetails } from "../src/lib/types";

let count = 0;
function check(name: string, run: () => void) {
  run();
  count += 1;
  console.log(`ok  ${name}`);
}

const students = [2, 1, 3].map((rollNo) => ({ studentId: `s${rollNo}`, rollNo, name: `Student ${rollNo}` }));
const marks: ScanDetails = { kind: "marks", subject: "Maths", topic: "Fractions", total: 10, date: "2026-12-18" };
const attendance: ScanDetails = { kind: "attendance", date: "2026-12-18" };
const read = (...rows: [number | null, string, boolean?][]): Reading => ({
  isRegister: true,
  rows: rows.map(([rollNo, value, sure = true]) => ({ rollNo, name: "", value, written: value, sure })),
});
/** Each row as "value" or "value?" when the teacher must check it. */
const show = (details: ScanDetails, reading: Reading) =>
  toScanRows(details, students, reading)?.map((r) => `${r.value}${r.unclear ? "?" : ""}`) ?? null;

check("every student is listed in roll number order", () => {
  assert.deepEqual(toScanRows(marks, students, read([3, "7"]))!.map((r) => r.rollNo), [1, 2, 3]);
});
check("clear marks are accepted, also 0 and half marks", () => {
  assert.deepEqual(show(marks, read([1, "0"], [2, "7.5"], [3, "10"])), ["0", "7.5", "10"]);
});
check("marks: above the total, text and negative are left empty for checking", () => {
  assert.deepEqual(show(marks, read([1, "11"], [2, "seven"], [3, "5"])), ["null?", "null?", "5"]);
  assert.deepEqual(show(marks, read([1, "-3"], [2, "1e1"], [3, "5"])), ["null?", "null?", "5"]);
});
check("a missing student or blank cell is never turned into 0 or absent", () => {
  assert.deepEqual(show(marks, read([1, "5"], [2, ""])), ["5", "null?", "null?"]);
  assert.deepEqual(show(attendance, read([1, "present"], [2, ""])), ["present", "null?", "null?"]);
});
check("absent in a quiz means no mark, with nothing to check", () => {
  assert.deepEqual(show(marks, read([1, "Absent"], [2, "5"], [3, "6"])), ["null", "5", "6"]);
});
check("doubtful rows, and rows read twice with different values, must be checked", () => {
  assert.deepEqual(show(marks, read([1, "7", false], [2, "5"], [2, "6"], [3, "4"], [3, "4"])), ["7?", "5?", "4"]);
});
check("unknown roll numbers are ignored", () => {
  assert.deepEqual(show(marks, read([99, "5"], [null, "6"], [1, "5"])), ["5", "null?", "null?"]);
});
check("not a register, or nothing read: no rows at all", () => {
  assert.equal(show(marks, { isRegister: false, rows: [] }), null);
  assert.equal(show(marks, read()), null);
  assert.equal(show(marks, read([1, "?"])), null);
});

/** Two readings of the same photo, compared. */
const compare = (...readings: Reading[]) =>
  combineReadings(marks, students, readings)?.map((r) => `${r.value}${r.unclear ? "?" : ""}`) ?? null;

check("two readings: same is accepted, a difference is left empty for checking", () => {
  assert.deepEqual(compare(read([1, "5"], [2, "6"], [3, "7"]), read([1, "5"], [2, "6.0"], [3, "1"])), ["5", "6", "null?"]);
  const few = [read([1, "5"], [2, "6"]), read([1, "5"], [2, "8"])]; // differ on half of the rows read
  assert.deepEqual(compare(...few), ["5?", "null?", "null?"]);
  assert.deepEqual(compare(read([1, "5"], [2, "6"], [3, "7"]), read([1, "5"], [2, "6", false], [3, "7"])), ["5", "6?", "7"]);
});
check("one model slips a row: the photo is read again, and the right pair is used", () => {
  const good = read([1, "5"], [2, "6"], [3, "7"]);
  const slipped = read([1, "6"], [2, "7"], [3, "7"]);
  assert.equal(shouldReadAgain(marks, students, good, good), false);
  assert.equal(shouldReadAgain(marks, students, slipped, good), true);
  assert.deepEqual(compare(...closestPair(marks, students, [slipped, good], [good])), ["5", "6", "7"]);
  // The same wrong guess twice by one model is not agreement.
  assert.equal(compare(...closestPair(marks, students, [slipped, slipped], [good])), null);
});
check("two readings: too many differences, or one sees no register, means unreadable", () => {
  assert.equal(compare(read([1, "5"], [2, "6"], [3, "7"]), read([1, "4"], [2, "6"], [3, "1"])), null);
  assert.equal(compare(read([1, "5"], [2, "6"], [3, "7"]), { isRegister: false, rows: [] }), null);
});
check("only one reading: every row must be checked", () => {
  assert.deepEqual(compare(read([1, "5"], [2, "6"], [3, "7"])), ["5?", "6?", "7?"]);
});

const row = (studentId: string, value: unknown) => ({ studentId, value });
check("saving: empty marks are kept apart, not saved as 0", () => {
  assert.deepEqual(checkRows(marks, [row("s1", 0), row("s2", null), row("s3", 4)], students), { filled: [row("s1", 0), row("s3", 4)], empty: ["s2"] });
});
check("saving: wrong values, other classes and copies are refused", () => {
  const rest = [row("s2", 5), row("s3", 5)];
  assert.throws(() => checkRows(marks, [row("s1", 11), ...rest], students));
  assert.throws(() => checkRows(marks, [row("s1", "present"), ...rest], students));
  assert.throws(() => checkRows(marks, [row("other", 5), ...rest], students), /not in this class/);
  assert.throws(() => checkRows(marks, [row("s1", 5), row("s1", 6), row("s2", 5)], students), /twice/);
  assert.throws(() => checkRows(marks, ["s1", "s2", "s3"].map((id) => row(id, null)), students), /nothing to save/);
});
check("saving marks needs every student in the list, also the empty ones", () => {
  assert.throws(() => checkRows(marks, [row("s1", 5)], students), /missing/);
});
check("saving attendance needs every student", () => {
  const all = [row("s1", "present"), row("s2", "absent"), row("s3", "leave")];
  assert.equal(checkRows(attendance, all, students).filled.length, 3);
  assert.throws(() => checkRows(attendance, all.slice(1), students));
});
check("details: bad dates, subjects and totals are refused", () => {
  assert.ok(scanDetails.safeParse({ ...marks, date: todayInPakistan() }).success);
  for (const wrong of [{ date: "2099-01-01" }, { date: "2026-02-30" }, { subject: "Art" }, { topic: " " }, { total: 0 }]) {
    assert.ok(!scanDetails.safeParse({ ...marks, ...wrong }).success, JSON.stringify(wrong));
  }
  assert.equal(todayInPakistan(new Date("2026-12-19T20:00:00Z")), "2026-12-20");
});

check("adding a student: names, roll number and mobile number are checked", () => {
  const good = { classId: "c-1", grade: "6", section: "A", name: "  Sara   Khan ", rollNo: "21", parentName: "Imran Khan", parentPhone: "0300 1234567", language: "ur" };
  assert.deepEqual(checkStudent(good), { ok: true, student: { classId: "c-1", grade: "6", section: "A", name: "Sara Khan", rollNo: 21, parentName: "Imran Khan", parentPhone: "923001234567", language: "ur" } });
  for (const phone of ["+92 300 1234567", "0092-300-1234567", "3001234567", "+92 0300 1234567"]) assert.equal(mobileNumber(phone), "923001234567", phone);
  for (const phone of ["", "0300 123456", "042 35761234", "0300 12345678", "abc"]) assert.equal(mobileNumber(phone), null, phone);
  assert.ok(checkStudent({ ...good, name: "\u0633\u0627\u0631\u06c1 \u062e\u0627\u0646" }).ok);
  const bad = checkStudent({ ...good, name: "", rollNo: "0", parentName: "A1", parentPhone: "12", language: "ur" });
  assert.ok(!bad.ok && Object.keys(bad.errors).length === 4);
  assert.ok(!checkStudent(null).ok);
});

console.log(`\nAll ${count} checks passed.`);
