import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getReport } from "@/lib/data";
import { fullDate } from "@/lib/messages";
import { GRADE_STEPS } from "@/lib/report";
import { BOX, Field } from "../../../form-parts";
import { LoadingCards } from "../../../loading-cards";

type Props = PageProps<"/school/students/[id]/report">;

async function ReportData({ params, searchParams }: Props) {
  const [{ id }, { from, to }] = await Promise.all([params, searchParams]);
  const report = await getReport(id, from, to);
  if (!report) notFound();
  const { school, student, results, attendance } = report;
  const facts = [
    ["Student", student.name], ["Class", student.className], ["Roll number", String(student.rollNo)], ["Parent", student.parentName],
    ["Admission number", student.admissionNo], ["Date of birth", student.dateOfBirth && fullDate(student.dateOfBirth)],
  ].filter(([, value]) => value);

  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8 print:p-0">
      <div className="print:hidden">
        <Link href={`/school/students/${id}`} className="text-[15px] font-medium text-[#1957d2] hover:underline">Back to {student.name}</Link>
        <form className="mt-4 flex flex-wrap items-end gap-4">
          <Field id="from" label="From"><Input id="from" name="from" type="date" defaultValue={report.from} className={BOX} /></Field>
          <Field id="to" label="To"><Input id="to" name="to" type="date" defaultValue={report.to} className={BOX} /></Field>
          <Button type="submit" variant="outline" className="h-[46px] rounded-[10px] px-5">Show these dates</Button>
          <PrintButton />
        </form>
        {school.name ? null : <p className="mt-4 text-sm text-[#8d5406]">Your school&apos;s name is missing at the top. <Link href="/school/details" className="font-medium underline">Add it once here</Link>.</p>}
      </div>

      <article className="mt-6 rounded-[16px] border border-[#e2e6ee] p-6 text-[#131f35] md:p-10 print:mt-0 print:border-0 print:p-0">
        <header>
          {school.name ? <p dir="auto" className="text-[24px] font-bold text-[#0c2d6f]">{school.name}</p> : null}
          {school.address || school.phone ? <p dir="auto" className="mt-1 text-sm text-[#586478]">{[school.address, school.phone].filter(Boolean).join(", ")}</p> : null}
          <h1 className="mt-4 text-[20px] font-semibold">Report card</h1>
          <p className="text-sm text-[#586478]">{fullDate(report.from)} to {fullDate(report.to)}</p>
        </header>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 print:grid-cols-3">
          {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-[#586478]">{label}</dt><dd className="font-medium">{value}</dd></div>)}
        </dl>

        <h2 className="mt-8 text-[18px] font-semibold">Marks</h2>
        {results.total === null ? <p className="mt-2 text-[15px] text-[#586478]">No marks between these dates.</p> : (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-left text-[15px]">
              <thead><tr className="border-b border-[#cdd3df] text-sm text-[#586478]">{["Subject", "Tests", "Marks", "Percent", "Grade"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {[...results.subjects, results.total].map((r) => (
                  <tr key={r.subject} className={`border-b border-[#e2e6ee] ${r === results.total ? "font-semibold" : ""}`}>
                    <th scope="row" className="py-2 pr-3 font-[inherit]">{r.subject}</th><td className="pr-3">{r.tests}</td><td className="pr-3">{r.obtained} out of {r.total}</td><td className="pr-3">{r.percent}%</td><td>{r.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-[#586478]">{GRADE_STEPS.map(([percent, grade]) => `${grade} from ${percent}%`).join(", ")}, F below 40%</p>
          </div>
        )}

        <h2 className="mt-8 text-[18px] font-semibold">Attendance</h2>
        <p className="mt-2 text-[15px]">
          {attendance.percent === null ? "No attendance between these dates." : `Present on ${attendance.present} of ${attendance.total} days (${attendance.percent}%). Absent: ${attendance.absent}. On leave: ${attendance.leave}.`}
        </p>

        <div className="mt-10"><p className="text-sm text-[#586478]">Remarks</p><div className="mt-8 border-b border-[#8e9ab0]" /></div>
        <div className="mt-16 grid grid-cols-3 gap-6 text-sm text-[#586478]">
          {[`Class teacher${student.teacherName ? `: ${student.teacherName}` : ""}`, `Principal${school.head ? `: ${school.head}` : ""}`, "Parent"].map((who) => <p key={who} className="border-t border-[#8e9ab0] pt-2">{who}</p>)}
        </div>
      </article>
    </main>
  );
}

export default function ReportPage(props: Props) {
  return <Suspense fallback={<LoadingCards />}><ReportData {...props} /></Suspense>;
}
