"use client";

import { PageTitle } from "@/components/icon-tile";
import { GraduationCap } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadCsv } from "@/lib/csv";
import type { School } from "@/lib/school";
import { STATUS_LABEL, type SchoolStudent, type StudentStatus } from "@/lib/student-profile";
import { BOX, BUTTON_LINK, Field, Select, TEXT_BUTTON } from "../form-parts";
import { StudentStatusTag } from "./student-status-tag";

const STEP = 50; // rows shown at a time

/** Finds by name, parent, roll number, admission number or phone. "0300" also finds "+92 300". */
function matches(student: SchoolStudent, search: string): boolean {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  if ([student.name, student.parentName, student.admissionNo].some((v) => v.toLowerCase().includes(text))) return true;
  if (/^\d{1,3}$/.test(text) && student.rollNo === Number(text)) return true;
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length >= 3 && /^[\d\s+()-]+$/.test(text) && student.phone.replace(/\D/g, "").includes(digits);
}

export function StudentsView({ students, classes }: { students: SchoolStudent[]; classes: School["classes"] }) {
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [status, setStatus] = useState<StudentStatus | "all">("active");
  const [shown, setShown] = useState(STEP);
  const found = students.filter((s) => (status === "all" || s.status === status) && (!classId || s.classId === classId) && matches(s, search));

  const download = () => downloadCsv("students.csv", [
    ["Class", "Roll No", "Name", "Parent", "WhatsApp Number", "Admission No", "Status"],
    ...found.map((s) => [s.className, s.rollNo, s.name, s.parentName, s.phone, s.admissionNo, STATUS_LABEL[s.status]]),
  ]);

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle icon={GraduationCap} tone="navy">Students</PageTitle>
        {classes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/school/next-class" className={TEXT_BUTTON}>Move to next class</Link>
            <Link href="/school/students/import" className={TEXT_BUTTON}>Add many from a file</Link>
            <Link href="/school/students/new" className={BUTTON_LINK}>Add student</Link>
          </div>
        ) : null}
      </div>
      {classes.length === 0 ? <p className="mt-2 text-sm text-[#586478]">Add a class first, on the Classes page.</p> : null}

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-[minmax(0,1fr)_200px_200px]">
        <div className="col-span-2 md:col-span-1">
          <Field id="search" label="Search">
            <Input id="search" type="search" placeholder="Name, parent, roll number or phone" value={search} onChange={(e) => { setSearch(e.target.value); setShown(STEP); }} className={BOX} />
          </Field>
        </div>
        <Field id="class-filter" label="Class">
          <Select id="class-filter" value={classId} onChange={(e) => { setClassId(e.target.value); setShown(STEP); }}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field id="status-filter" label="Status">
          <Select id="status-filter" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setShown(STEP); }}>
            {(Object.keys(STATUS_LABEL) as StudentStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            <option value="all">Everyone</option>
          </Select>
        </Field>
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-baseline justify-between gap-3">
        <p aria-live="polite" className="text-sm text-[#586478]">{found.length} {found.length === 1 ? "student" : "students"}</p>
        {found.length > 0 ? <button type="button" onClick={download} className={TEXT_BUTTON}>Download this list for Excel</button> : null}
      </div>
      {found.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">No student matches this search.</p> : (
        <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee]">
          {found.slice(0, shown).map((s) => (
            <li key={s.id}>
              <Link href={`/school/students/${s.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-[#f7f9fd] md:grid-cols-[minmax(0,1.2fr)_150px_minmax(0,1fr)_160px_100px]">
                <span className="truncate font-medium text-[#131f35]">{s.name}</span>
                <span className="text-sm text-[#586478]">{s.className}, roll {s.rollNo}</span>
                <span className="truncate text-sm text-[#586478]">{s.parentName}</span>
                <span className="hidden text-sm text-[#586478] md:block">{s.phone}</span>
                <span className="justify-self-end"><StudentStatusTag status={s.status} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown ? <Button type="button" variant="outline" onClick={() => setShown(shown + STEP)} className="mt-4 h-[46px] rounded-[10px] px-5">Show more</Button> : null}
    </main>
  );
}
