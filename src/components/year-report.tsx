import { CardSheet, GRADES_NOTE, SHEET_HEAD, SHEET_TABLE } from "@/components/report-card";
import { fullDate } from "@/lib/messages";
import type { Report } from "@/lib/report-data";

/** Marks, exams and attendance of one student between two days. */
export function YearReport({ report: { school, student, results, attendance, exams, remark }, from, to }: { report: Report; from: string; to: string }) {
  const rows = results.total === null ? [] : [...results.subjects, results.total];
  return (
    <CardSheet school={school} title="Report card" dates={`${fullDate(from)} to ${fullDate(to)}`} remark={remark} teacherName={student.teacherName} facts={[
      ["Student", student.name], ["Class", student.className], ["Roll number", String(student.rollNo)], ["Parent", student.parentName],
      ["Admission number", student.admissionNo], ["Date of birth", student.dateOfBirth && fullDate(student.dateOfBirth)],
    ]}>
      <h3 className="mt-8 text-[18px] font-semibold">Marks in class tests</h3>
      {rows.length === 0 ? <p className="mt-2 text-[15px] text-[#586478]">No marks between these dates.</p> : (
        <div className="overflow-x-auto">
          <table className={SHEET_TABLE}>
            <thead><tr className={SHEET_HEAD}>{["Subject", "Tests", "Marks", "Percent", "Grade"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.subject} className={`border-b border-[#e2e6ee] ${r === results.total ? "font-semibold" : ""}`}>
                  <th scope="row" className="py-2 pr-3 font-[inherit]">{r.subject}</th><td className="pr-3">{r.tests}</td><td className="pr-3">{r.obtained} out of {r.total}</td><td className="pr-3">{r.percent}%</td><td>{r.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {exams.length > 0 ? (
        <>
          <h3 className="mt-8 text-[18px] font-semibold">Exams</h3>
          <table className={SHEET_TABLE}>
            <thead><tr className={SHEET_HEAD}>{["Exam", "Marks", "Percent", "Grade"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{exams.map(({ id, classId, name, result: { total } }) => total ? <tr key={`${id}-${classId}`} className="border-b border-[#e2e6ee]"><th scope="row" className="py-2 pr-3 font-normal">{name}</th><td className="pr-3">{total.obtained} out of {total.total}</td><td className="pr-3">{total.percent}%</td><td>{total.grade}</td></tr> : null)}</tbody>
          </table>
        </>
      ) : null}
      {rows.length > 0 || exams.length > 0 ? <p className="mt-2 text-xs text-[#586478]">{GRADES_NOTE}</p> : null}
      <h3 className="mt-8 text-[18px] font-semibold">Attendance</h3>
      <p className="mt-2 text-[15px]">
        {attendance.percent === null ? "No attendance between these dates." : `Present on ${attendance.present} of ${attendance.total} days (${attendance.percent}%). Absent: ${attendance.absent}. On leave: ${attendance.leave}.`}
      </p>
    </CardSheet>
  );
}
