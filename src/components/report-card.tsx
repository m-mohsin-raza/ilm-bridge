import type { ExamCard, ExamCards } from "@/lib/exam-data";
import { showMark } from "@/lib/exams";
import { fullDate } from "@/lib/messages";
import { GRADE_STEPS } from "@/lib/report";
import type { Remark } from "@/lib/remarks";
import type { SchoolDetails } from "@/lib/school-details";

export const SHEET_TABLE = "mt-3 w-full text-left text-[15px]";
export const SHEET_HEAD = "border-b border-[#cdd3df] text-sm text-[#586478]";
export const GRADES_NOTE = `${GRADE_STEPS.map(([percent, grade]) => `${grade} from ${percent}%`).join(", ")}, F below 40%`;

type SheetProps = {
  school: SchoolDetails; title: string; dates: string; facts: [label: string, value: string][];
  remark: Remark | null; teacherName: string; children: React.ReactNode;
};

/** One printed page about a student. Always in English and left to right. Each one starts on a new page. */
export function CardSheet({ school, title, dates, facts, remark, teacherName, children }: SheetProps) {
  return (
    <article dir="ltr" lang="en" className="mt-6 rounded-[16px] border border-[#e2e6ee] bg-white p-5 font-sans leading-normal text-[#131f35] md:p-10 print:mt-0 print:break-after-page print:border-0 print:p-0 print:last:break-after-auto">
      <header>
        {school.name ? <p dir="auto" className="text-[24px] font-bold text-[#0c2d6f]">{school.name}</p> : null}
        {school.address || school.phone ? <p dir="auto" className="mt-1 text-sm text-[#586478]">{[school.address, school.phone].filter(Boolean).join(", ")}</p> : null}
        <h2 className="mt-4 text-[20px] font-semibold">{title}</h2>
        <p className="text-sm text-[#586478]">{dates}</p>
      </header>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 print:grid-cols-3">
        {facts.filter(([, value]) => value).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-[#586478]">{label}</dt><dd className="font-medium [overflow-wrap:anywhere]">{value}</dd></div>)}
      </dl>
      {children}
      <div className="mt-8">
        <p className="text-sm text-[#586478]">Remarks</p>
        {remark ? <p dir="auto" className="mt-1 text-[15px] [overflow-wrap:anywhere]">{remark.body}</p> : <div className="mt-8 border-b border-[#8e9ab0]" />}
      </div>
      <div className="mt-16 grid grid-cols-3 gap-4 text-sm text-[#586478] md:gap-6">
        {[`Class teacher${teacherName ? `: ${teacherName}` : ""}`, `Principal${school.head ? `: ${school.head}` : ""}`, "Parent"].map((who) => <p key={who} className="border-t border-[#8e9ab0] pt-2">{who}</p>)}
      </div>
    </article>
  );
}

/** The result of one student in one exam. */
export function ExamCardSheet({ data: { school, exam, className, teacherName }, card }: { data: Omit<ExamCards, "cards">; card: ExamCard }) {
  const { lines, total, missing } = card.result;
  const facts: [string, string][] = [["Student", card.name], ["Class", className], ["Roll number", String(card.rollNo)], ["Parent", card.parentName], ["Admission number", card.admissionNo]];
  return (
    <CardSheet school={school} title={`Result card: ${exam.name}`} dates={exam.from === exam.to ? fullDate(exam.from) : `${fullDate(exam.from)} to ${fullDate(exam.to)}`} facts={facts} remark={card.remark} teacherName={teacherName}>
      <table className={`${SHEET_TABLE} mt-8`}>
        <thead><tr className={SHEET_HEAD}>{["Subject", "Marks", "Percent", "Grade"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.subject} className="border-b border-[#e2e6ee]">
              <th scope="row" className="py-2 pr-3 font-normal">{l.subject}</th>
              <td className="pr-3">{!l.mark ? "Not entered" : l.mark.absent ? `Absent (out of ${l.total})` : `${showMark(l.mark)} out of ${l.total}`}</td>
              <td className="pr-3">{l.percent === null ? "" : `${l.percent}%`}</td><td>{l.grade}</td>
            </tr>
          ))}
          {total ? <tr className="border-b border-[#e2e6ee] font-semibold"><th scope="row" className="py-2 pr-3">Total</th><td className="pr-3">{total.obtained} out of {total.total}</td><td className="pr-3">{total.percent}%</td><td>{total.grade}</td></tr> : null}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-[#586478]">{GRADES_NOTE}{missing > 0 ? ". Subjects that are not entered are not in the total" : ""}</p>
    </CardSheet>
  );
}
