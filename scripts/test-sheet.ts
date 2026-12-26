// Checks how an Excel or CSV sheet is read: which column, which student, and what the teacher must check.
// Needs no keys, internet or database. Run: npm run test:sheet
import assert from "node:assert/strict";
import type { ScanDetails } from "../src/lib/types";
import { emptySheet, findTable, guessColumn, readColumn, type Cell } from "../src/lib/sheet";
import { readSheet } from "../src/lib/read-sheet";

let count = 0;
async function check(name: string, run: () => void | Promise<void>) {
  await run();
  count += 1;
  console.log(`ok  ${name}`);
}

const students = ["Ali Hassan", "Fatima Noor", "Bilal Ashraf"].map((name, i) => ({ studentId: `s${i + 1}`, rollNo: i + 1, name }));
const marks: ScanDetails = { kind: "marks", subject: "Maths", topic: "Fractions", total: 10, date: "2026-12-18" };
const attendance: ScanDetails = { kind: "attendance", date: "2026-12-18" };
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** The chosen heading, then each student as "value" or "value?" when the teacher must check it. */
function read(details: ScanDetails, cells: Cell[][]) {
  const table = findTable(cells)!;
  const column = guessColumn(table, details);
  const { rows, notInClass } = readColumn(table, column, details, students);
  return { column: table.columns.find((c) => c.index === column)?.label ?? null, rows: rows.map((r) => `${r.value}${r.unclear ? "?" : ""}`), notInClass };
}
const three = (heading: Cell, ...values: Cell[]): Cell[][] => [["Roll No", "Name", heading], ...students.map((s, i) => [s.rollNo, s.name, values[i] ?? null])];

async function main() {
  await check("clear marks are read exactly, also 0, halves, text and 7/10", () => {
    assert.deepEqual(read(marks, three("Marks", 0, "7.5", "7/10")), { column: "Marks", rows: ["0", "7.5", "7"], notInClass: [] });
  });
  await check("a mark above the total, of another total, negative or a word must be checked", () => {
    assert.deepEqual(read(marks, three("Marks", 11, "7/20", -2)).rows, ["null?", "null?", "null?"]);
    assert.deepEqual(read(marks, three("Marks", "seven", true, day("2026-07-10"))).rows, ["null?", "null?", "null?"]);
  });
  await check("a blank cell is never 0, and absent is a clear answer without a mark", () => {
    assert.deepEqual(read(marks, three("Marks", null, "Ab", 5)).rows, ["null?", "null", "5"]);
  });
  await check("attendance in words, letters and Urdu", () => {
    assert.deepEqual(read(attendance, three("Attendance", "P", "absent", "Leave")).rows, ["present", "absent", "leave"]);
    assert.deepEqual(read(attendance, three("Status", "ح", "غ", "x")).rows, ["present", "absent", "null?"]);
  });
  await check("titles above, totals below and other columns do not matter", () => {
    const cells: Cell[][] = [["City School"], [], ["Sr", "Roll No.", "Student Name", "Father Name", "Obtained Marks"], [1, 2, "Fatima Noor", "Noor", 9], [2, 1, "Ali Hassan", "Hassan", 4], [null, null, "Total", null, 13]];
    assert.deepEqual(read(marks, cells), { column: "Obtained Marks", rows: ["4", "9", "null?"], notInClass: [] });
  });
  await check("the column of the topic is chosen, and two possible ones are left to the teacher", () => {
    const cells = (...names: string[]): Cell[][] => [["Roll", "Name", ...names], [1, "Ali Hassan", 3, 8]];
    assert.equal(read(marks, cells("Decimals", "Fractions quiz")).column, "Fractions quiz");
    assert.deepEqual(read(marks, cells("Quiz 1", "Quiz 2")), { column: null, rows: ["null?", "null?", "null?"], notInClass: [] });
    assert.equal(read(marks, cells("Fractions 1", "Fractions 2")).column, null);
  });
  await check("attendance uses only the column of that day", () => {
    const cells = (...headings: Cell[]): Cell[][] => [["Roll", "Name", ...headings], [1, "Ali Hassan", "P", "A"]];
    for (const heading of [day("2026-12-18"), "18/12/2026", "18-12-26", "18 Dec", "Fri 18 December 2026", "2026-12-18", 18]) {
      assert.equal(read(attendance, cells("17/12/2026", heading)).rows[0], "absent", String(heading));
    }
    assert.equal(read(attendance, cells("16/12/2026", "17/12/2026")).column, null);
    assert.equal(read(attendance, three("17/12/2026", "P", "P", "P")).column, null);
  });
  await check("another name on the roll number must be checked, and a full name is followed", () => {
    assert.deepEqual(read(marks, [["Roll", "Name", "Marks"], [1, "Sara Khan", 5]]).rows, ["5?", "null?", "null?"]);
    assert.deepEqual(read(marks, [["Roll", "Name", "Marks"], [1, "Bilal Ashraf", 5]]).rows, ["null?", "null?", "5?"]);
    assert.deepEqual(read(marks, [["Roll", "Name", "Marks"], [1, "ali", 5]]).rows[0], "5");
  });
  await check("without roll numbers the full name is enough", () => {
    assert.deepEqual(read(marks, [["Name", "Marks"], ["fatima  noor", 6]]).rows, ["null?", "6", "null?"]);
  });
  await check("a student twice must be checked, and strangers are listed", () => {
    const cells: Cell[][] = [["Roll", "Name", "Marks"], [1, "Ali Hassan", 5], [1, "Ali Hassan", 6], [2, "Fatima Noor", 7], [2, "Fatima Noor", 7], [44, "Sara Khan", 3]];
    assert.deepEqual(read(marks, cells), { column: "Marks", rows: ["null?", "7?", "null?"], notInClass: ["44. Sara Khan"] });
  });
  await check("a sheet without headings is refused", () => assert.equal(findTable([[1, "Ali Hassan", 5]]), null));

  await check("the empty sheet can be filled in and read again", async () => {
    const filled = emptySheet("marks", students).replace('"Ali Hassan",', '"Ali Hassan",8');
    const sheet = await readSheet(new File([filled], "marks.csv"));
    assert.ok(sheet.ok);
    assert.equal(readColumn(sheet.table, guessColumn(sheet.table, marks), marks, students).rows[0].value, 8);
    const semicolons = await readSheet(new File(["Roll No;Name;Marks\r\n1;Ali Hassan;8\r\n"], "a.CSV"));
    assert.ok(semicolons.ok && semicolons.table.columns.length === 1);
  });
  await check("wrong files get a clear answer", async () => {
    for (const [name, words] of [["old.xls", "Save As"], ["photo.jpg", ".xlsx"], ["broken.xlsx", "could not open"], ["empty.csv", "headings"]]) {
      const sheet = await readSheet(new File(["hello"], name));
      assert.ok(!sheet.ok && sheet.error.includes(words), name);
    }
  });
  console.log(`\nAll ${count} checks passed.`);
}
void main();
