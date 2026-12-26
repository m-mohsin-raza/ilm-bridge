import type { Cell } from "./sheet";
import { fillRolls, findStudents, type StudentDraft } from "./student-list";
import { readStudentList } from "./school-actions";
import { shrinkPhoto } from "./shrink-photo";

// Opens a student list in the school's browser. Excel, CSV and Word tables are read exactly.
// Only a PDF, a photo, or a Word file without a table goes to the AI.

const MAX_BYTES = 3_500_000;
const MAX_WORD_XML = 20_000_000; // opened size, against a file made to fill the memory

export type StudentFile = { ok: true; students: StudentDraft[]; byAi: boolean } | { ok: false; error: string };
const problem = (error: string): StudentFile => ({ ok: false, error });

async function readCells(file: File, type: string): Promise<Cell[][][]> {
  if (type === "csv") {
    const { default: papa } = await import("papaparse");
    return [papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data];
  }
  const { default: readExcel } = await import("read-excel-file/browser");
  return (await readExcel(file)).map((sheet) => sheet.data as Cell[][]);
}

/** The tables of a Word file, and all of its text. */
async function readWord(file: File): Promise<{ tables: Cell[][][]; text: string }> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => f.name === "word/document.xml" && f.originalSize < MAX_WORD_XML });
  const page = new DOMParser().parseFromString(strFromU8(files["word/document.xml"]), "application/xml");
  const all = (from: Document | Element, tag: string) => [...from.getElementsByTagName(tag)];
  const words = (from: Element) => all(from, "w:p").map((p) => all(p, "w:t").map((t) => t.textContent).join("")).join(" ").trim();
  return {
    tables: all(page, "w:tbl").map((table) => all(table, "w:tr").map((row) => all(row, "w:tc").map(words))),
    text: all(page, "w:p").map((p) => all(p, "w:t").map((t) => t.textContent).join("")).filter(Boolean).join("\n"),
  };
}

async function askAi(input: { file: File } | { text: string }): Promise<StudentFile> {
  const form = new FormData();
  if ("file" in input) form.set("file", input.file);
  else form.set("text", input.text);
  const read = await readStudentList(form);
  return read.ok ? { ok: true, students: read.students, byAi: true } : read;
}

/** taken: roll numbers already used in the class. Rows without a number get the next free one. */
export async function readStudentFile(file: File, taken: Iterable<number>): Promise<StudentFile> {
  const type = file.name.toLowerCase().split(".").pop() ?? "";
  const isPhoto = file.type.startsWith("image/");
  if (type === "xls") return problem("This is an old Excel file. Open it in Excel, choose Save As, and save it as .xlsx.");
  if (type === "doc") return problem("This is an old Word file. Open it in Word, choose Save As, and save it as .docx.");
  if (!isPhoto && !["xlsx", "csv", "docx", "pdf"].includes(type)) return problem("Choose an Excel, Word or PDF file, or a photo.");
  if (!isPhoto && file.size > MAX_BYTES) return problem("This file is bigger than 3.5 MB. Keep only the student list in it, and try again.");

  let found: StudentFile;
  if (isPhoto) {
    let photo: File;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      return problem("This photo could not be opened. Try a JPG or PNG photo.");
    }
    found = await askAi({ file: photo });
  } else if (type === "pdf") {
    found = await askAi({ file: new File([file], "list.pdf", { type: "application/pdf" }) });
  } else {
    let tables: Cell[][][];
    let text = "";
    try {
      if (type === "docx") ({ tables, text } = await readWord(file));
      else tables = await readCells(file, type);
    } catch {
      return problem("We could not open this file. If it has a password, remove it. Then save it again.");
    }
    const students = tables.map(findStudents).find((list) => list !== null && list.length > 0);
    if (students) found = { ok: true, students, byAi: false };
    else if (text.trim()) found = await askAi({ text });
    else return problem("We could not find the students. The list needs headings like Roll No and Name.");
  }
  return found.ok ? { ...found, students: fillRolls(found.students, taken) } : found;
}
