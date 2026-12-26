// Turns an Excel or CSV sheet into rows for the teacher to check. No AI here: the cells are read exactly.
// No network and no file reading in this file, so it is easy to test: npm run test:sheet
import { shortName } from "./calculate";
import type { ClassStudent } from "./register";
import type { Attendance, ScanDetails, ScanRow } from "./types";

export type Cell = string | number | boolean | Date | null;
export type SheetColumn = { index: number; label: string; heading: Cell };
export type SheetTable = {
  roll: number | null; // where the roll numbers are
  name: number | null;
  columns: SheetColumn[]; // the ones that can hold marks or attendance
  rows: Cell[][];
};
export type SheetResult = { rows: ScanRow[]; notInClass: string[] };

const HEADING_ROWS = 15; // a school name or a title is often above the headings

const ROLL = /^(roll|r)[\s.]*(no|num|number|#)?[\s.:]*$|^رول( نمبر)?$/i;
const NAME = /^(student'?s?\s*)?name[\s.:]*$|^students?$|^name of (the )?student$|^نام$/i;
const OTHER = /^(s|sr|serial)[\s.]*(no|num|number|#)?[\s.:]*$|father|mother|parent|guardian|phone|mobile|whatsapp|contact|address|^class$|^section$|remark|grade|percent|%|^gender$|admission|date of birth|^dob$/i;
const MARKS = /mark|obtained|score|نمبر/i;
const ATTENDANCE = /attendance|status|حاضری/i;

const text = (cell: Cell | undefined): string =>
  cell === null || cell === undefined ? "" : cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell).replace(/\s+/g, " ").trim();

/** Null if no row has a heading for the roll number or the name. */
export function findTable(cells: Cell[][]): SheetTable | null {
  const at = cells.slice(0, HEADING_ROWS).findIndex((row) => row.some((cell) => ROLL.test(text(cell)) || NAME.test(text(cell))));
  if (at < 0) return null;
  const headings = cells[at];
  const find = (kind: RegExp) => {
    const index = headings.findIndex((cell) => kind.test(text(cell)));
    return index < 0 ? null : index;
  };
  const roll = find(ROLL);
  const name = find(NAME);
  const columns = headings.flatMap((heading, index): SheetColumn[] => {
    const label = text(heading);
    return !label || index === roll || index === name || OTHER.test(label) ? [] : [{ index, label, heading }];
  });
  return { roll, name, columns, rows: cells.slice(at + 1) };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Does this heading mean this day? "26/12/2026", "26-12", "26 Dec" and a real Excel date do. Null if it is not a date at all. */
function isDay(heading: Cell, date: string): boolean | null {
  const [year, month, day] = date.split("-").map(Number);
  if (heading instanceof Date) return text(heading) === date;
  const label = text(heading).toLowerCase();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(label);
  if (iso) return Number(iso[1]) === year && Number(iso[2]) === month && Number(iso[3]) === day;
  const parts = /^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,? )?(\d{1,2})(?:[/.\- ]([a-z]{3,9}|\d{1,2}))?(?:[/.\-, ]+(\d{2}|\d{4}))?$/.exec(label);
  if (!parts) return null;
  const [, d, m, y] = parts;
  if (Number(d) < 1 || Number(d) > 31) return null;
  const monthNumber = m === undefined ? month : /\d/.test(m) ? Number(m) : MONTHS.indexOf(m.slice(0, 3)) + 1;
  if (monthNumber < 1 || monthNumber > 12) return null;
  return Number(d) === day && monthNumber === month && (y === undefined || Number(y) % 100 === year % 100);
}

/** The column to read, or null if the teacher must choose. It never guesses between two that both could be right. */
export function guessColumn(table: SheetTable, details: ScanDetails): number | null {
  const only = (columns: SheetColumn[]) => (columns.length === 1 ? columns[0].index : null);
  if (details.kind === "attendance") {
    const sameDay = table.columns.filter((c) => isDay(c.heading, details.date));
    if (sameDay.length > 0) return only(sameDay);
    // A column of another day must not be saved for this day.
    const noDate = table.columns.filter((c) => isDay(c.heading, details.date) === null);
    return only(noDate.filter((c) => ATTENDANCE.test(c.label))) ?? (table.columns.length === 1 ? only(noDate) : null);
  }
  const topic = details.topic.trim().toLowerCase();
  const sameTopic = table.columns.filter((c) => topic !== "" && c.label.toLowerCase().includes(topic));
  if (sameTopic.length > 0) return only(sameTopic);
  return only(table.columns.filter((c) => MARKS.test(c.label) && !/total/i.test(c.label))) ?? only(table.columns);
}

const ABSENT = /^(a|ab|abs|absent|غ)\.?$/i;

/** known is false for anything that is not a clear mark, so the teacher looks at it. */
function readMark(cell: Cell, total: number): { value: number | null; known: boolean } {
  const written = text(cell);
  if (ABSENT.test(written)) return { value: null, known: true }; // no mark to save
  const parts = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(written);
  if (!parts || cell instanceof Date) return { value: null, known: false };
  const mark = Number(parts[1]);
  const sameTotal = parts[2] === undefined || Number(parts[2]) === total;
  return mark <= total && sameTotal ? { value: mark, known: true } : { value: null, known: false };
}

function readAttendance(cell: Cell): { value: Attendance | null; known: boolean } {
  const written = text(cell);
  const value: Attendance | null = /^(p|present|✓|✔|ح)\.?$/i.test(written) ? "present" : ABSENT.test(written) ? "absent" : /^(l|leave|on leave|ر)\.?$/i.test(written) ? "leave" : null;
  return { value, known: value !== null };
}

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{M}]/gu, "");
/** The same child, even if the sheet has only the first name or no surname. */
const sameName = (a: string, b: string) => plain(a) === plain(b) || plain(shortName(a)) === plain(shortName(b));

/**
 * One row for every student in the class, in roll number order.
 * Anything missing, impossible, written twice or under another name is marked unclear.
 */
export function readColumn(table: SheetTable, column: number | null, details: ScanDetails, students: ClassStudent[]): SheetResult {
  const found = new Map<string, { value: ScanRow["value"]; clear: boolean }>();
  const notInClass: string[] = [];

  for (const row of table.rows) {
    const rollText = table.roll === null ? "" : text(row[table.roll]);
    const name = table.name === null ? "" : text(row[table.name]);
    const rollNo = /^\d{1,3}$/.test(rollText) ? Number(rollText) : null;
    // Totals and signatures under the list have no roll number.
    if (table.roll === null ? !name : rollNo === null) continue;

    const byRoll = rollNo === null ? undefined : students.find((s) => s.rollNo === rollNo);
    const byName = name ? students.filter((s) => plain(s.name) === plain(name)) : [];
    // If the roll number and the full name are two different students, the name is right more often.
    const student = byName.length === 1 && byName[0] !== byRoll ? byName[0] : byRoll ?? (byName.length === 1 ? byName[0] : undefined);
    if (!student) {
      notInClass.push([rollText, name].filter(Boolean).join(". "));
      continue;
    }
    const sure = (table.roll === null || student === byRoll) && (!name || sameName(name, student.name));
    const cell = column === null ? null : row[column] ?? null;
    const { value, known } = details.kind === "marks" ? readMark(cell, details.total) : readAttendance(cell);
    const before = found.get(student.studentId);
    if (before) found.set(student.studentId, { value: before.value === value ? value : null, clear: false });
    else found.set(student.studentId, { value, clear: sure && known });
  }

  const rows = [...students]
    .sort((a, b) => a.rollNo - b.rollNo)
    .map(({ studentId, rollNo, name }): ScanRow => {
      const read = found.get(studentId);
      return { studentId, rollNo, name, value: read?.value ?? null, unclear: !read?.clear };
    });
  return { rows, notInClass };
}

/** An empty sheet with the class list, for Excel. The first sign lets Excel show Urdu names. */
export function emptySheet(kind: ScanDetails["kind"], students: ClassStudent[]): string {
  const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = students.map((s) => `${s.rollNo},${quote(s.name)},`);
  return `\uFEFF${[`Roll No,Name,${kind === "marks" ? "Marks" : "Attendance"}`, ...lines].join("\r\n")}\r\n`;
}
