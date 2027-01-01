"use client";

import { useState } from "react";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { StatusTag } from "@/components/status-tag";
import { Input } from "@/components/ui/input";
import { LOW_ATTENDANCE_BELOW, WEAK_BELOW } from "@/lib/calculate";
import { downloadCsv } from "@/lib/csv";
import type { HelpStudent } from "@/lib/overview";
import { BOX, Field, Select, TEXT_BUTTON } from "../../form-parts";

const PROBLEMS = { all: "Every problem", at_risk: "At risk (both problems)", attendance: "Low attendance", topic: "Weak topic" } as const;
type Problem = keyof typeof PROBLEMS;

const hasLowAttendance = (s: HelpStudent) => s.attendance !== null && s.attendance < LOW_ATTENDANCE_BELOW;
const shows = (s: HelpStudent, problem: Problem) =>
  problem === "all" || (problem === "at_risk" ? s.status === "at_risk" : problem === "attendance" ? hasLowAttendance(s) : s.topics.length > 0);
const percentText = (value: number | null) => (value === null ? "—" : `${value}%`);

/** Everyone behind the "Need help" number of the dashboard. */
export function NeedHelpView({ list, classes, total, onlyAtRisk }: { list: HelpStudent[]; classes: { id: string; name: string }[]; total: number; onlyAtRisk: boolean }) {
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [problem, setProblem] = useState<Problem>(onlyAtRisk ? "at_risk" : "all");
  const text = search.trim().toLowerCase();
  const found = list.filter((s) => shows(s, problem) && (!classId || s.classId === classId) && (s.name.toLowerCase().includes(text) || s.topics.some((t) => t.topic.toLowerCase().includes(text))));

  const download = () => downloadCsv("students-who-need-help.csv", [
    ["Class", "Roll No", "Name", "Status", "Attendance %", "Average %", "Weak topics"],
    ...found.map((s) => [s.className, s.rollNo, s.name, s.status === "at_risk" ? "At risk" : "Needs help", s.attendance ?? "", s.average ?? "", s.topics.map((t) => `${t.topic} (${t.subject}) ${t.percent}%`).join("; ")]),
  ]);

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <Link href="/school/overview" className={TEXT_BUTTON}>Back to the dashboard</Link>
      <div className="mt-3"><PageTitle icon={LifeBuoy} tone="red">Students who need help</PageTitle></div>
      <p className="mt-2 text-sm leading-6 text-[#586478]">{list.length} of {total} students. Attendance is below {LOW_ATTENDANCE_BELOW}% in the last 25 school days, or a topic is below {WEAK_BELOW}%. At risk means both.</p>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-[minmax(0,1fr)_200px_240px]">
        <div className="col-span-2 md:col-span-1">
          <Field id="help-search" label="Search"><Input id="help-search" type="search" autoComplete="off" placeholder="Student or topic" value={search} onChange={(e) => setSearch(e.target.value)} className={BOX} /></Field>
        </div>
        <Field id="help-class" label="Class">
          <Select id="help-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field id="help-problem" label="Problem">
          <Select id="help-problem" value={problem} onChange={(e) => setProblem(e.target.value as Problem)}>
            {(Object.keys(PROBLEMS) as Problem[]).map((p) => <option key={p} value={p}>{PROBLEMS[p]}</option>)}
          </Select>
        </Field>
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-baseline justify-between gap-3">
        <p aria-live="polite" className="text-sm text-[#586478]">{found.length} {found.length === 1 ? "student" : "students"}</p>
        {found.length > 0 ? <button type="button" onClick={download} className={TEXT_BUTTON}>Download this list for Excel</button> : null}
      </div>
      {found.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">{list.length === 0 ? "Every student is on track." : "No student matches."}</p> : (
        <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee]">
          {found.map((s) => (
            <li key={s.id}>
              <Link href={`/school/students/${s.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 px-5 py-3.5 hover:bg-[#f7f9fd] md:grid-cols-[minmax(0,1fr)_130px_130px_minmax(0,1.3fr)_100px]">
                <span className="min-w-0"><span className="block truncate font-medium text-[#131f35]">{s.name}</span><span className="block text-sm text-[#586478]">{s.className}, roll {s.rollNo}</span></span>
                <span className="justify-self-end md:order-last"><StatusTag status={s.status} /></span>
                <span className={`text-sm ${hasLowAttendance(s) ? "font-medium text-[#b02a2d]" : "text-[#586478]"}`}>Attendance {percentText(s.attendance)}</span>
                <span className="text-right text-sm text-[#586478] md:text-left">Average {percentText(s.average)}</span>
                <span className="col-span-2 text-sm text-[#131f35] md:col-span-1">{s.topics.length === 0 ? <span className="text-[#586478]">No weak topic</span> : <>{s.topics.slice(0, 2).map((t) => `${t.topic} ${t.percent}%`).join(", ")}{s.topics.length > 2 ? ` and ${s.topics.length - 2} more` : ""}</>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
