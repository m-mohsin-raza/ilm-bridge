"use client";

import { useState, type FormEvent } from "react";
import { NotebookPen } from "lucide-react";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addHomework, checkHomework, deleteHomework } from "@/lib/class-actions";
import type { Homework } from "@/lib/homework";
import { fullDate } from "@/lib/messages";
import type { Subject } from "@/lib/subjects";

type Checks = Record<string, boolean>;

function summary({ students }: Homework): string {
  const done = students.filter((s) => s.done === true).length;
  const missing = students.filter((s) => s.done === false).length;
  return done + missing === 0 ? "Not checked yet" : `${done} did it, ${missing} did not`;
}

/** Homework of the open class: give it, then tick who did it. */
export function HomeworkView({ className, subjects, homework, today }: { className: string; subjects: Subject[]; homework: Homework[]; today: string }) {
  const empty: { subject: string; task: string; dueDate: string } = { subject: subjects[0] ?? "", task: "", dueDate: "" };
  const [form, setForm] = useState(empty);
  const [checking, setChecking] = useState<{ homework: Homework; checks: Checks } | null>(null);
  const { error, setError, isPending, save } = useSave();

  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addHomework({ ...form, subject: form.subject as Subject }), "Parents can see the homework now", () => setForm({ ...empty, subject: form.subject }));
  }
  function open(h: Homework) {
    setError(null);
    setChecking({ homework: h, checks: Object.fromEntries(h.students.flatMap((s) => (s.done === null ? [] : [[s.studentId, s.done]]))) });
  }
  const mark = (id: string, done: boolean) => setChecking((now) => now && { ...now, checks: { ...now.checks, [id]: done } });
  const restDone = () => setChecking((now) => now && { ...now, checks: { ...Object.fromEntries(now.homework.students.map((s) => [s.studentId, true])), ...now.checks } });

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <PageTitle icon={NotebookPen} tone="blue">Homework</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">{className}. Parents see the homework, and whether their own child did it.</p>

        {subjects.length > 0 ? (
          <form onSubmit={submit} noValidate className="mb-6 rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
            <h2 className="text-[19px] font-semibold text-[#131f35]">Give homework</h2>
            <fieldset disabled={isPending} className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
              <Field id="homework-subject" label="Subject"><Select id="homework-subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>{subjects.map((s) => <option key={s}>{s}</option>)}</Select></Field>
              <Field id="homework-day" label="For which day?"><Input id="homework-day" type="date" min={today} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={BOX} /></Field>
              <div className="sm:col-span-2"><Field id="homework-task" label="Homework"><Textarea id="homework-task" dir="auto" maxLength={500} placeholder="Exercise 4.2, questions 1 to 5" value={form.task} onChange={(e) => setForm({ ...form, task: e.target.value })} className="min-h-[84px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field></div>
            </fieldset>
            {checking ? null : <ErrorText>{error}</ErrorText>}
            <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Give homework"}</Button>
          </form>
        ) : null}

        {homework.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">No homework yet.</p> : (
          <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
            {homework.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
                <div className="min-w-0 flex-1 basis-[260px]">
                  <h2 dir="auto" className="whitespace-pre-line text-[16px] font-semibold text-[#131f35] [overflow-wrap:anywhere]">{h.task}</h2>
                  <p className="mt-0.5 text-sm text-[#586478]">{h.subject}, for {fullDate(h.dueDate)}. {h.teacherName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <p className="text-sm font-medium text-[#131f35]">{summary(h)}</p>
                  {subjects.includes(h.subject) ? (
                    <div className="flex gap-6">
                      <button type="button" disabled={isPending} onClick={() => open(h)} className={TEXT_BUTTON}>Who did it?</button>
                      <button type="button" disabled={isPending} onClick={() => { if (window.confirm("Delete this homework? Parents will not see it anymore.")) save(() => deleteHomework(h.id), "Homework deleted"); }} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={checking !== null} onOpenChange={(isOpen) => { if (!isOpen && !isPending) setChecking(null); }}>
        <DialogContent className="max-h-[92svh] overflow-y-auto rounded-[16px] bg-white p-5 sm:max-w-[520px] md:p-6">
          <DialogTitle className="text-[20px] font-bold text-[#0c2d6f]">Who did the homework?</DialogTitle>
          <DialogDescription dir="auto" className="line-clamp-2 text-sm text-[#586478]">{checking?.homework.task ?? ""}</DialogDescription>
          {checking ? (
            <>
              <button type="button" disabled={isPending} onClick={restDone} className={`justify-self-start ${TEXT_BUTTON}`}>The rest did it</button>
              <ul className="divide-y divide-[#e2e6ee] rounded-[10px] border border-[#e2e6ee]">
                {checking.homework.students.map((s) => (
                  <li key={s.studentId} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <span className="min-w-0 truncate text-[15px] text-[#131f35]"><span className="inline-block w-8 text-sm text-[#586478]">{s.rollNo}</span>{s.name}</span>
                    <span className="flex shrink-0 gap-1.5">
                      {([[true, "Yes", "border-[#1b683e] bg-[#1b683e] text-white"], [false, "No", "border-[#b02a2d] bg-[#b02a2d] text-white"]] as const).map(([done, label, chosen]) => (
                        <button key={label} type="button" aria-label={`${s.name}: ${label}`} aria-pressed={checking.checks[s.studentId] === done} disabled={isPending} onClick={() => mark(s.studentId, done)} className={`h-9 w-12 rounded-[8px] border text-sm font-semibold ${checking.checks[s.studentId] === done ? chosen : "border-[#cdd3df] bg-white text-[#586478]"}`}>{label}</button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <ErrorText>{error}</ErrorText>
              <div className="sticky -bottom-5 flex gap-3 bg-white py-3 md:-bottom-6">
                <Button type="button" disabled={isPending || Object.keys(checking.checks).length === 0} onClick={() => save(() => checkHomework(checking.homework.id, checking.checks), "Saved", () => setChecking(null))} className="h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save"}</Button>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setChecking(null)} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
