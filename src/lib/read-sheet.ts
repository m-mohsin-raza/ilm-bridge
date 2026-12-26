import { findTable, type Cell, type SheetTable } from "./sheet";

// Opens an Excel or CSV file in the teacher's browser. The file itself is never uploaded.

const MAX_BYTES = 3_000_000;

export type SheetFile = { ok: true; table: SheetTable } | { ok: false; error: string };

const problem = (error: string): SheetFile => ({ ok: false, error });

export async function readSheet(file: File): Promise<SheetFile> {
  const type = file.name.toLowerCase().split(".").pop();
  if (type === "xls") return problem("This is an old Excel file. Open it in Excel, choose Save As, and save it as .xlsx.");
  if (type !== "xlsx" && type !== "csv") return problem("Choose an Excel file (.xlsx) or a .csv file.");
  if (file.size > MAX_BYTES) return problem("This file is too big. Keep only the class list in it, and try again.");

  let sheets: Cell[][][];
  try {
    if (type === "csv") {
      const { default: papa } = await import("papaparse");
      sheets = [papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data];
    } else {
      const { default: readExcel } = await import("read-excel-file/browser");
      sheets = (await readExcel(file)).map((sheet) => sheet.data as Cell[][]);
    }
  } catch {
    return problem("We could not open this file. If it has a password, remove it. Then save it again in Excel.");
  }
  const table = sheets.map(findTable).find((found) => found !== null);
  if (!table) return problem("We could not find the class list. The first row needs headings like Roll No, Name and Marks.");
  if (table.columns.length === 0) return problem("The sheet has no column with marks or attendance. Add one with a heading, and try again.");
  return { ok: true, table };
}
