"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { BOX, BUTTON_LINK, ErrorText, Field, Select, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteQuiz, editQuiz } from "@/lib/actions";
import { counted } from "@/lib/activity";
import { fullDate } from "@/lib/messages";
import type { Quiz, QuizForm } from "@/lib/quiz";

const toForm = (q: Quiz): QuizForm => ({ topic: q.topic, date: q.date, total: String(q.total), marks: Object.fromEntries(q.marks.map((m) => [m.studentId, m.obtained === null ? "" : String(m.obtained)])) });

/** Saved quizzes of the open class, to correct or delete. */
export function QuizzesView({ className, subjects, quizzes, today }: { className: string; subjects: readonly string[]; quizzes: Quiz[]; today: string }) {
  const [subject, setSubject] = useState("");
  const [editing, setEditing] = useState<{ quiz: Quiz; form: QuizForm } | null>(null);
  const { error, setError, isPending, save } = useSave();
  const shown = quizzes.filter((q) => !subject || q.subject === subject);
  const change = (part: Partial<QuizForm>) => setEditing((now) => now && { ...now, form: { ...now.form, ...part } });
  const tooHigh = (mark: string) => mark.trim() !== "" && Number(mark) > Number(editing?.form.total);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (editing) save(() => editQuiz(editing.quiz.id, editing.form), "Quiz saved", () => setEditing(null));
  }
  function remove(quiz: Quiz) {
    if (window.confirm(`Delete ${quiz.subject} ${quiz.title} (${quiz.topic}) with ${counted(quiz.marked, "mark")}? You cannot undo this.`)) save(() => deleteQuiz(quiz.id), "Quiz deleted");
  }

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageTitle icon={ClipboardList} tone="blue">My quizzes</PageTitle>
            <p className="mt-2 text-sm text-[#586478]">{className}. Correct a wrong mark, topic, date or total here. Messages that are already written stay as they are.</p>
          </div>
          {subjects.length > 1 ? <div className="w-full sm:w-[200px]"><Field id="quiz-subject" label="Subject"><Select id="quiz-subject" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All my subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</Select></Field></div> : null}
        </div>
        {editing ? null : <ErrorText>{error}</ErrorText>}
        {shown.length === 0 ? (
          <section className="rounded-[16px] border border-[#e2e6ee] bg-white p-8 text-center">
            <h2 className="text-[19px] font-semibold text-[#131f35]">No quizzes yet</h2>
            <p className="mb-5 mt-1 text-sm text-[#586478]">Marks that you scan or type appear here.</p>
            <Link href="/teacher/scan" className={BUTTON_LINK}>Add marks</Link>
          </section>
        ) : (
          <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
            {shown.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
                <div className="min-w-0">
                  <h2 dir="auto" className="text-[17px] font-semibold text-[#131f35] [overflow-wrap:anywhere]">{q.topic}</h2>
                  <p className="mt-0.5 text-sm text-[#586478]">{q.subject}, {q.title}. {fullDate(q.date)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <p className="text-sm text-[#586478]">Out of {q.total}, {counted(q.marked, "student")}{q.average === null ? "" : <>, average <span className="font-semibold text-[#131f35]">{q.average}%</span></>}</p>
                  <div className="flex gap-6">
                  <button type="button" disabled={isPending} onClick={() => { setError(null); setEditing({ quiz: q, form: toForm(q) }); }} className={TEXT_BUTTON}>Edit</button>
                  <button type="button" disabled={isPending} onClick={() => remove(q)} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Dialog open={editing !== null} onOpenChange={(isOpen) => { if (!isOpen && !isPending) setEditing(null); }}>
        <DialogContent className="max-h-[92svh] overflow-y-auto rounded-[16px] bg-white p-5 sm:max-w-[560px] md:p-6">
          <DialogTitle className="text-[20px] font-bold text-[#0c2d6f]">Correct this quiz</DialogTitle>
          <DialogDescription className="text-sm text-[#586478]">{editing ? `${editing.quiz.subject}, ${editing.quiz.title}` : ""}</DialogDescription>
          {editing ? (
            <form onSubmit={submit} noValidate>
              <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Field id="quiz-topic" label="Topic"><Input id="quiz-topic" dir="auto" autoComplete="off" maxLength={80} value={editing.form.topic} onChange={(e) => change({ topic: e.target.value })} className={BOX} /></Field></div>
                <Field id="quiz-day" label="Date"><Input id="quiz-day" type="date" max={today} value={editing.form.date} onChange={(e) => change({ date: e.target.value })} className={BOX} /></Field>
                <Field id="quiz-total" label="Total marks"><Input id="quiz-total" inputMode="decimal" autoComplete="off" value={editing.form.total} onChange={(e) => change({ total: e.target.value })} className={BOX} /></Field>
                <div className="sm:col-span-2">
                  <h3 className="text-sm font-medium text-[#131f35]">Marks</h3>
                  <ul className="mt-2 divide-y divide-[#e2e6ee] rounded-[10px] border border-[#e2e6ee]">
                    {editing.quiz.marks.map((m) => {
                      const mark = editing.form.marks[m.studentId];
                      return (
                        <li key={m.studentId} className="flex items-center justify-between gap-3 px-3 py-1.5">
                          <span className="min-w-0 truncate text-[15px] text-[#131f35]"><span className="inline-block w-8 text-sm text-[#586478]">{m.rollNo}</span>{m.name}</span>
                          <Input aria-label={`${m.name} marks`} aria-invalid={tooHigh(mark)} inputMode="decimal" autoComplete="off" value={mark} onChange={(e) => change({ marks: { ...editing.form.marks, [m.studentId]: e.target.value } })} className={`h-9 w-[76px] shrink-0 rounded-[8px] bg-white px-2 text-center text-base ${tooHigh(mark) ? "border-[#b02a2d]" : ""}`} />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </fieldset>
              <ErrorText>{error}</ErrorText>
              <div className="sticky -bottom-5 mt-3 flex gap-3 bg-white py-3 md:-bottom-6">
                <Button type="submit" disabled={isPending} className="h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save"}</Button>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setEditing(null)} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
