"use client";

import { useMemo, useState } from "react";
import { Spinner } from "@/components/spinner";
import { Input } from "@/components/ui/input";
import { downloadCsv } from "@/lib/csv";
import { readStudentFile } from "@/lib/read-student-file";
import { EMPTY_DRAFT, fillRolls, LIST_HEADINGS, MAX_STUDENTS, rowProblems, type StudentDraft } from "@/lib/student-list";
import type { Lang } from "@/lib/types";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "./form-parts";

const COLUMNS: { key: Exclude<keyof StudentDraft, "gender">; label: string; width: string; type?: string }[] = [
  { key: "rollNo", label: "Roll", width: "w-[64px]" },
  { key: "name", label: "Student's name", width: "w-[180px]" },
  { key: "parentName", label: "Parent's name", width: "w-[180px]" },
  { key: "parentPhone", label: "WhatsApp number", width: "w-[150px]" },
  { key: "admissionNo", label: "Admission no.", width: "w-[120px]" },
  { key: "dateOfBirth", label: "Date of birth", width: "w-[150px]", type: "date" },
  { key: "address", label: "Address", width: "w-[200px]" },
];
const CELL = "h-9 rounded-[8px] bg-white px-2 text-sm md:text-sm";

type Props = {
  rows: StudentDraft[];
  onChange: (rows: StudentDraft[]) => void;
  taken: Map<number, string>; // roll numbers already in the class
  language: Lang;
  onLanguage: (language: Lang) => void;
  onBusy?: (busy: boolean) => void;
};

/** Reads a list from a file and shows every student in a table to check. It saves nothing itself. */
export function StudentFile({ rows, onChange, taken, language, onLanguage, onBusy }: Props) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [byAi, setByAi] = useState(false);
  const problems = useMemo(() => rowProblems(rows, taken), [rows, taken]);
  const wrong = problems.filter(Boolean).length;
  const noPhone = rows.filter((r) => !r.parentPhone.trim()).length;

  async function choose(file: File | undefined) {
    if (!file) return;
    if (rows.length > 0 && !window.confirm("Replace the students in the table with this file?")) return;
    setError(null);
    setReading(true);
    onBusy?.(true);
    try {
      const read = await readStudentFile(file, taken.keys());
      if (!read.ok) return setError(read.error);
      if (read.students.length > MAX_STUDENTS) return setError(`This file has ${read.students.length} students. Add at most ${MAX_STUDENTS} at a time.`);
      setByAi(read.byAi);
      onChange(read.students);
    } catch {
      setError("The file could not be read. Check your internet and try again.");
    } finally {
      setReading(false);
      onBusy?.(false);
    }
  }

  const change = (index: number, key: keyof StudentDraft, value: string) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="student-file" label="Excel, Word or PDF file, or a photo of the list">
          <Input
            id="student-file"
            type="file"
            accept=".xlsx,.xls,.csv,.docx,.doc,.pdf,image/*"
            disabled={reading}
            onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void choose(file); }}
            className={`${BOX} py-2.5 text-sm`}
          />
        </Field>
        <Field id="list-language" label="Language for messages to these parents">
          <Select id="list-language" value={language} onChange={(e) => onLanguage(e.target.value as Lang)}>
            <option value="ur">Urdu</option>
            <option value="en">English</option>
          </Select>
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <button type="button" onClick={() => downloadCsv("student-list.csv", [LIST_HEADINGS])} className={TEXT_BUTTON}>Get an empty sheet</button>
        <button type="button" disabled={reading || rows.length >= MAX_STUDENTS} onClick={() => onChange(fillRolls([...rows, EMPTY_DRAFT], taken.keys()))} className={TEXT_BUTTON}>Add a row by hand</button>
        {rows.length > 0 ? <button type="button" disabled={reading} onClick={() => onChange([])} className={TEXT_BUTTON}>Clear the table</button> : null}
      </div>
      {reading ? <p role="status" className="mt-4 flex items-center gap-2 text-[15px] text-[#586478]"><Spinner /> Reading the file. A PDF or photo can take half a minute.</p> : null}
      <ErrorText>{error}</ErrorText>

      {rows.length > 0 && !reading ? (
        <>
          <p aria-live="polite" className="mt-5 text-[15px] font-medium text-[#131f35]">
            {rows.length} {rows.length === 1 ? "student" : "students"}{wrong > 0 ? `, ${wrong} to correct` : ", ready to add"}
          </p>
          {byAi ? <p className="mt-1 text-sm text-[#8d5406]">AI read this file, so check every name and number with the original.</p> : null}
          {noPhone > 0 ? <p className="mt-1 text-sm text-[#586478]">{noPhone} without a WhatsApp number. You can add it later, but until then the parent gets no messages.</p> : null}
          <div className="relative mt-3 max-h-[420px] overflow-auto rounded-[12px] border border-[#e2e6ee]">
            <table className="text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#f7f9fd] text-[#586478]">
                <tr>
                  {COLUMNS.map((c) => <th key={c.key} scope="col" className="px-1.5 py-2 font-medium first:pl-3">{c.label}</th>)}
                  <th scope="col" className="px-1.5 py-2 font-medium">Girl or boy</th>
                  <th scope="col"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index} className={`align-top ${problems[index] ? "bg-[#feebe9]" : ""}`}>
                    {COLUMNS.map((c) => (
                      <td key={c.key} className="px-1.5 py-1.5 first:pl-3">
                        <Input dir="auto" type={c.type} aria-label={`${c.label}, row ${index + 1}`} value={row[c.key]} onChange={(e) => change(index, c.key, e.target.value)} className={`${CELL} ${c.width}`} />
                        {c.key === "name" && problems[index] ? <p className="mt-1 w-[180px] text-xs text-[#b02a2d]">{problems[index]}</p> : null}
                      </td>
                    ))}
                    <td className="px-1.5 py-1.5">
                      <select aria-label={`Girl or boy, row ${index + 1}`} value={row.gender} onChange={(e) => change(index, "gender", e.target.value)} className={`${CELL} w-[80px] border border-input`}>
                        <option value="">—</option><option value="girl">Girl</option><option value="boy">Boy</option>
                      </select>
                    </td>
                    <td className="px-3 py-3"><button type="button" aria-label={`Remove row ${index + 1}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} className="text-sm font-medium text-[#b02a2d] hover:underline">Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
