"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteExam, showExam, writeDateSheet, writeExam } from "@/lib/exam-actions";
import type { PaperForm, SchoolExam } from "@/lib/exams";
import { shortDate } from "@/lib/messages";
import { SUBJECTS, type Subject } from "@/lib/subjects";
import { showTime } from "@/lib/timetable";
import { BOX, ErrorText, Select, TEXT_BUTTON } from "../../form-parts";
import { useSave } from "../../use-save";
import { ExamFields, examState } from "../exams-view";

type Item = { id: string; name: string; students: number; taught: Subject[] };
const CARD = "rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6";
const SMALL = "h-[42px] rounded-[10px] px-5";

/** The date sheet of one class, which can be saved for other classes too. */
function SheetDialog({ exam, item, classes, onClose }: { exam: SchoolExam; item: Item; classes: Item[]; onClose: () => void }) {
  const saved = exam.papers.filter((p) => p.classId === item.id);
  const [papers, setPapers] = useState<PaperForm[]>(saved.length > 0
    ? saved.map((p) => ({ subject: p.subject, date: p.date, start: p.start, total: String(p.total) }))
    : item.taught.map((subject) => ({ subject, date: "", start: "09:00", total: "100" })));
  const [also, setAlso] = useState<string[]>([]);
  const { error, isPending, save } = useSave();
  const change = (i: number, part: Partial<PaperForm>) => setPapers(papers.map((p, n) => (n === i ? { ...p, ...part } : p)));
  const left = SUBJECTS.filter((s) => !papers.some((p) => p.subject === s));
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !isPending) onClose(); }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-[16px] p-5 sm:max-w-[760px] md:p-6">
        <DialogTitle className="text-[19px] font-semibold text-[#131f35]">Date sheet of {item.name}</DialogTitle>
        <DialogDescription className="text-sm text-[#586478]">From {shortDate(exam.from)} to {shortDate(exam.to)}.</DialogDescription>
        <fieldset disabled={isPending} className="min-w-0">
          <ul className="divide-y divide-[#e2e6ee]">
            {papers.map((p, i) => (
              <li key={p.subject} className="grid grid-cols-2 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_150px_120px_90px_64px]">
                <span className="text-[15px] font-medium text-[#131f35]">{p.subject}</span>
                <button type="button" onClick={() => setPapers(papers.filter((_, n) => n !== i))} aria-label={`Remove ${p.subject}`} className="justify-self-end text-sm font-medium text-[#b02a2d] hover:underline sm:order-last">Remove</button>
                <Input type="date" aria-label={`Date of ${p.subject}`} min={exam.from} max={exam.to} value={p.date} onChange={(e) => change(i, { date: e.target.value })} className={BOX} />
                <Input type="time" aria-label={`Time of ${p.subject}`} value={p.start} onChange={(e) => change(i, { start: e.target.value })} className={BOX} />
                <Input inputMode="decimal" autoComplete="off" aria-label={`Total marks of ${p.subject}`} placeholder="Total" value={p.total} onChange={(e) => change(i, { total: e.target.value })} className={BOX} />
              </li>
            ))}
          </ul>
          {left.length > 0 ? <div className="mt-2 sm:w-[260px]"><Select aria-label="Add a subject" value="" onChange={(e) => { if (e.target.value) setPapers([...papers, { subject: e.target.value as Subject, date: "", start: "09:00", total: "100" }]); }}><option value="">Add a subject</option>{left.map((s) => <option key={s}>{s}</option>)}</Select></div> : null}
          {classes.length > 1 ? (
            <fieldset className="mt-5">
              <legend className="text-sm font-medium text-[#131f35]">Save the same date sheet for</legend>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{classes.filter((c) => c.id !== item.id).map((c) => <label key={c.id} className="flex items-center gap-2 text-[15px] text-[#131f35]"><input type="checkbox" checked={also.includes(c.id)} onChange={(e) => setAlso(e.target.checked ? [...also, c.id] : also.filter((id) => id !== c.id))} className="size-4 accent-[#1957d2]" />{c.name}</label>)}</div>
              {also.length > 0 ? <p className="mt-2 text-sm text-[#8d5406]">This replaces the date sheet of these classes.</p> : null}
            </fieldset>
          ) : null}
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-3">
          <Button type="button" disabled={isPending} onClick={() => save(() => writeDateSheet(exam.id, [item.id, ...also], papers), "Date sheet saved", onClose)} className={SMALL}>{isPending ? "Saving..." : "Save date sheet"}</Button>
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose} className={SMALL}>Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ExamView({ exam, classes }: { exam: SchoolExam; classes: Item[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: exam.name, from: exam.from, to: exam.to });
  const [open, setOpen] = useState<Item | null>(null);
  const [asking, setAsking] = useState<"delete" | "results" | null>(null);
  const { error, isPending, save } = useSave();
  const papersOf = (c: Item) => exam.papers.filter((p) => p.classId === c.id);
  const missing = classes.flatMap((c) => papersOf(c).filter((p) => p.marked < c.students));
  const changed = form.name !== exam.name || form.from !== exam.from || form.to !== exam.to;
  const show = (what: "dates" | "results", on: boolean) => save(() => showExam(exam.id, what, on), on ? "Parents can see it now" : "Hidden from parents", () => setAsking(null));

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px] space-y-5">
        <div>
          <Link href="/school/exams" className="text-[15px] font-medium text-[#1957d2] hover:underline">All exams</Link>
          <div className="mt-2"><PageTitle icon={ClipboardList} tone="blue">{exam.name}</PageTitle></div>
          <p className="mt-2 text-sm text-[#586478]">{examState(exam)}.</p>
        </div>

        <section className={CARD}>
          <ExamFields form={form} onChange={setForm} disabled={isPending} />
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="button" disabled={isPending || !changed} onClick={() => save(() => writeExam(exam.id, form), "Exam saved")} className={SMALL}>Save</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => show("dates", !exam.datesOut)} className={SMALL}>{exam.datesOut ? "Hide the date sheet from parents" : "Show the date sheet to parents"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => (exam.resultsOut ? show("results", false) : setAsking("results"))} className={SMALL}>{exam.resultsOut ? "Hide the results from parents" : "Show the results to parents"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setAsking("delete")} className={`${SMALL} text-[#b02a2d]`}>Delete exam</Button>
          </div>
          {asking ? (
            <div className={`mt-4 rounded-[12px] p-4 ${asking === "delete" ? "bg-[#feebe9]" : "bg-[#ffeed3]"}`}>
              <p className="text-[15px] text-[#131f35]">{asking === "delete" ? "This deletes the date sheets and all marks of this exam. It cannot be undone." : `${missing.length > 0 ? `${missing.length} ${missing.length === 1 ? "paper has" : "papers have"} students without a mark. ` : "All marks are typed. "}Teachers cannot change marks while parents see the results.`}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {asking === "delete"
                  ? <Button type="button" disabled={isPending} onClick={() => save(() => deleteExam(exam.id), "Exam deleted", () => router.push("/school/exams"))} className={`${SMALL} bg-[#b02a2d] hover:bg-[#8f2124]`}>Delete it forever</Button>
                  : <Button type="button" disabled={isPending} onClick={() => show("results", true)} className={SMALL}>Show the results now</Button>}
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setAsking(null)} className={SMALL}>Not now</Button>
              </div>
            </div>
          ) : null}
          <ErrorText>{error}</ErrorText>
        </section>

        {classes.map((c) => {
          const papers = papersOf(c);
          return (
            <section key={c.id} className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[19px] font-semibold text-[#131f35]">{c.name}</h2>
                <span className="flex flex-wrap gap-5">
                  {papers.some((p) => p.marked > 0) ? <Link href={`/school/exams/${exam.id}/cards/${c.id}`} className={TEXT_BUTTON}>Result cards</Link> : null}
                  {exam.resultsOut ? null : <button type="button" disabled={isPending} onClick={() => setOpen(c)} aria-label={`${papers.length > 0 ? "Change" : "Make"} the date sheet of ${c.name}`} className={TEXT_BUTTON}>{papers.length > 0 ? "Change date sheet" : "Make date sheet"}</button>}
                </span>
              </div>
              {papers.length === 0 ? <p className="mt-1 text-sm text-[#586478]">No date sheet yet.</p> : (
                <ul className="mt-2 divide-y divide-[#e2e6ee]">
                  {papers.map((p) => (
                    <li key={p.id} className="grid grid-cols-2 gap-x-4 gap-y-1 py-2.5 text-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px_170px]">
                      <span className="font-medium text-[#131f35]">{p.subject}</span>
                      <span className="text-[#586478]">{shortDate(p.date)}{p.start ? `, ${showTime(p.start)}` : ""}</span>
                      <span className="text-[#586478]">Out of {p.total}</span>
                      <span className={p.marked >= c.students ? "text-[#1b683e]" : "text-[#8d5406]"}>{p.marked} of {c.students} marks typed</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {open ? <SheetDialog key={open.id} exam={exam} item={open} classes={classes} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}
