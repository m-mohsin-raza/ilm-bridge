"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { BOX, ErrorText, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { writeRemark } from "@/lib/class-actions";
import { writeExamMarks } from "@/lib/exam-actions";
import type { MarkPaper, TeacherExam } from "@/lib/exam-data";
import { showMark } from "@/lib/exams";
import { fullDate, shortDate } from "@/lib/messages";
import { MAX_REMARK } from "@/lib/remarks";
import type { Subject } from "@/lib/subjects";
import { showTime } from "@/lib/timetable";

type Student = { id: string; rollNo: number; name: string };
const WIDE = "max-h-[90svh] overflow-y-auto rounded-[16px] p-5 sm:max-w-[560px] md:p-6";

function MarksDialog({ paper, examName, students, onClose }: { paper: MarkPaper; examName: string; students: Student[]; onClose: () => void }) {
  const [marks, setMarks] = useState<Record<string, string>>(Object.fromEntries(students.map((s) => [s.id, showMark(paper.marks[s.id])])));
  const { error, isPending, save } = useSave();
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !isPending) onClose(); }}>
      <DialogContent className={WIDE}>
        <DialogTitle className="text-[19px] font-semibold text-[#131f35]">{paper.subject}, {examName}</DialogTitle>
        <DialogDescription className="text-sm text-[#586478]">Out of {paper.total}. Type A for a student who was absent, and leave the box empty if you do not have the mark yet.</DialogDescription>
        <form onSubmit={(e) => { e.preventDefault(); save(() => writeExamMarks(paper.id, marks), "Marks saved", onClose); }}>
          <fieldset disabled={isPending} className="min-w-0 divide-y divide-[#e2e6ee]">
            {students.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 py-2">
                <label htmlFor={`mark-${s.id}`} className="min-w-0 text-[15px] text-[#131f35]">{s.rollNo}. {s.name}</label>
                <Input id={`mark-${s.id}`} autoComplete="off" value={marks[s.id]} onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })} className={`${BOX} h-10 w-[90px] shrink-0 text-right`} />
              </div>
            ))}
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <div className="mt-4 flex gap-3">
            <Button type="submit" disabled={isPending} className="h-[42px] rounded-[10px] px-5">{isPending ? "Saving..." : "Save marks"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose} className="h-[42px] rounded-[10px] px-5">Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemarkLine({ examId, student, saved }: { examId: string; student: Student; saved: string }) {
  const [body, setBody] = useState(saved);
  const { error, isPending, save } = useSave();
  return (
    <li className="py-3">
      <label htmlFor={`remark-${student.id}`} className="text-[15px] font-medium text-[#131f35]">{student.rollNo}. {student.name}</label>
      <Textarea id={`remark-${student.id}`} dir="auto" maxLength={MAX_REMARK} disabled={isPending} value={body} onChange={(e) => setBody(e.target.value)} className="mt-2 min-h-[60px] rounded-[10px] bg-white px-3 py-2 text-base md:text-base" />
      <ErrorText>{error}</ErrorText>
      {body.trim() !== saved ? <button type="button" disabled={isPending} onClick={() => save(() => writeRemark(student.id, examId, body), "Remark saved")} className={`${TEXT_BUTTON} mt-1`}>{isPending ? "Saving..." : "Save remark"}</button> : null}
    </li>
  );
}

/** Exams of the open class: the date sheet, the marks of the teacher's subjects, and the class teacher's remarks. */
export function TeacherExamsView({ className, isClassTeacher, subjects, exams, students }: { className: string; isClassTeacher: boolean; subjects: Subject[]; exams: TeacherExam[]; students: Student[] }) {
  const [open, setOpen] = useState<{ paper: MarkPaper; exam: TeacherExam } | null>(null);
  const [remarks, setRemarks] = useState<string | null>(null);
  const writing = exams.find((e) => e.id === remarks);
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <PageTitle icon={GraduationCap} tone="blue">Exams</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">{className}. The school makes the date sheet. You type the marks of your subjects.</p>
        {exams.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">The school has not added an exam for this class yet.</p> : null}
        <div className="space-y-5">
          {exams.map((exam) => (
            <section key={exam.id} className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-[19px] font-semibold text-[#131f35] [overflow-wrap:anywhere]">{exam.name}</h2><p className="text-sm text-[#586478]">{fullDate(exam.from)} to {fullDate(exam.to)}{exam.resultsOut ? ". Parents see the results, so marks are closed." : ""}</p></div>
                {isClassTeacher ? <button type="button" onClick={() => setRemarks(exam.id)} className={TEXT_BUTTON}>Remarks for the result cards</button> : null}
              </div>
              <ul className="mt-3 divide-y divide-[#e2e6ee]">
                {exam.papers.map((p) => {
                  const mine = subjects.includes(p.subject);
                  const typed = students.filter((s) => p.marks[s.id]).length;
                  return (
                    <li key={p.id} className="grid grid-cols-2 items-center gap-x-4 gap-y-1 py-3 text-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_170px_110px]">
                      <span className="font-medium text-[#131f35]">{p.subject}, out of {p.total}</span>
                      <span className="text-[#586478]">{shortDate(p.date)}{p.start ? `, ${showTime(p.start)}` : ""}</span>
                      <span className="text-[#586478]">{mine || isClassTeacher ? `${typed} of ${students.length} marks typed` : ""}</span>
                      <span className="justify-self-end">{mine && !exam.resultsOut ? <button type="button" onClick={() => setOpen({ paper: p, exam })} aria-label={`Type ${p.subject} marks of ${exam.name}`} className={TEXT_BUTTON}>{typed > 0 ? "Change marks" : "Type marks"}</button> : null}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
      {open ? <MarksDialog key={open.paper.id} paper={open.paper} examName={open.exam.name} students={students} onClose={() => setOpen(null)} /> : null}
      {writing ? (
        <Dialog open onOpenChange={(now) => { if (!now) setRemarks(null); }}>
          <DialogContent className={WIDE}>
            <DialogTitle className="text-[19px] font-semibold text-[#131f35]">Remarks, {writing.name}</DialogTitle>
            <DialogDescription className="text-sm text-[#586478]">They are printed on the result cards, and parents can read them.</DialogDescription>
            <ul className="divide-y divide-[#e2e6ee]">{students.map((s) => <RemarkLine key={`${s.id}-${writing.remarks[s.id] ?? ""}`} examId={writing.id} student={s} saved={writing.remarks[s.id] ?? ""} />)}</ul>
          </DialogContent>
        </Dialog>
      ) : null}
    </main>
  );
}
