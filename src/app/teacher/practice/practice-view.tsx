"use client";

import { useState } from "react";
import { PencilRuler, Sparkles } from "lucide-react";
import { BOX, ErrorText, Field, Select } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { approvePractice, deletePractice, makePractice } from "@/lib/class-actions";
import { fullDate } from "@/lib/messages";
import { QUESTIONS, type PracticeSet } from "@/lib/practice";
import type { Subject } from "@/lib/subjects";

type Topic = { subject: string; topic: string; weak: number };
const DELETE = "text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50";

/** A draft. The teacher corrects it, and only then parents see it. */
function Draft({ set }: { set: PracticeSet }) {
  const [questions, setQuestions] = useState(set.questions);
  const { error, isPending, save } = useSave();
  const change = (i: number, part: Partial<PracticeSet["questions"][number]>) => setQuestions(questions.map((q, n) => (n === i ? { ...q, ...part } : q)));
  return (
    <li className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 dir="auto" className="text-[19px] font-semibold text-[#131f35]">{set.topic}, {set.subject}</h3>
        <span className="rounded-full bg-[#ffeed3] px-3 py-1 text-xs font-medium text-[#8d5406]">Check before parents see it</span>
      </div>
      <p className="mt-1 text-sm text-[#586478]">AI wrote these questions and answers, and it can make mistakes. Solve each one yourself.</p>
      <fieldset disabled={isPending} className="min-w-0">
        <ol className="mt-4 space-y-5">
          {questions.map((q, i) => (
            <li key={i} className="grid gap-3 md:grid-cols-[2fr_1fr]">
              <Field id={`question-${set.id}-${i}`} label={`Question ${i + 1}`}><Textarea id={`question-${set.id}-${i}`} dir="auto" maxLength={400} value={q.question} onChange={(e) => change(i, { question: e.target.value })} className="min-h-[72px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field>
              <Field id={`answer-${set.id}-${i}`} label="Answer"><Textarea id={`answer-${set.id}-${i}`} dir="auto" maxLength={300} value={q.answer} onChange={(e) => change(i, { answer: e.target.value })} className="min-h-[72px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field>
            </li>
          ))}
        </ol>
      </fieldset>
      <ErrorText>{error}</ErrorText>
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <Button type="button" disabled={isPending} onClick={() => save(() => approvePractice(set.id, questions), "Parents can see the questions now")} className="h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Approve for parents"}</Button>
        <button type="button" disabled={isPending} onClick={() => { if (window.confirm("Delete these questions?")) save(() => deletePractice(set.id), "Questions deleted"); }} className={DELETE}>Delete</button>
      </div>
    </li>
  );
}

export function PracticeView({ className, subjects, sets, topics }: { className: string; subjects: Subject[]; sets: PracticeSet[]; topics: Topic[] }) {
  const weakest = topics.find((t) => t.weak > 0);
  const [subject, setSubject] = useState<string>(weakest?.subject ?? subjects[0] ?? "");
  const [topic, setTopic] = useState(weakest?.topic ?? "");
  const { error, isPending, save } = useSave();
  const drafts = sets.filter((s) => s.status === "draft");
  const approved = sets.filter((s) => s.status === "approved");
  const weak = topics.filter((t) => t.weak > 0).slice(0, 6);

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <PageTitle icon={PencilRuler} tone="blue">Practice questions</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">{className}. AI writes {QUESTIONS} questions for a topic, you check them, and then parents see them.</p>

        {subjects.length > 0 ? (
          <form onSubmit={(e) => { e.preventDefault(); save(() => makePractice({ subject, topic }), "The questions are ready to check"); }} noValidate className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
            {weak.length > 0 ? (
              <div className="mb-5">
                <h2 className="text-sm font-medium text-[#131f35]">Topics where students need help</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {weak.map((t) => {
                    const chosen = t.subject === subject && t.topic === topic;
                    return <button key={`${t.subject}-${t.topic}`} type="button" aria-pressed={chosen} disabled={isPending} onClick={() => { setSubject(t.subject); setTopic(t.topic); }} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${chosen ? "border-[#1957d2] bg-[#e6efff] text-[#1448b0]" : "border-[#cdd3df] bg-white text-[#131f35]"}`}>{t.topic}, {t.subject} ({t.weak} {t.weak === 1 ? "student" : "students"})</button>;
                  })}
                </div>
              </div>
            ) : null}
            <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Field id="practice-subject" label="Subject"><Select id="practice-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((s) => <option key={s}>{s}</option>)}</Select></Field>
              <Field id="practice-topic" label="Topic">
                <Input id="practice-topic" dir="auto" list="practice-topics" maxLength={80} autoComplete="off" value={topic} onChange={(e) => setTopic(e.target.value)} className={BOX} />
                <datalist id="practice-topics">{topics.filter((t) => t.subject === subject).map((t) => <option key={t.topic} value={t.topic} />)}</datalist>
              </Field>
            </fieldset>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isPending} className="mt-4 h-[46px] gap-2 rounded-[10px] px-6"><Sparkles aria-hidden="true" className="size-4" />{isPending ? "Writing the questions..." : `Write ${QUESTIONS} questions`}</Button>
          </form>
        ) : null}

        {drafts.length > 0 ? <section className="mt-8"><h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">To check</h2><ul className="space-y-4">{drafts.map((s) => <Draft key={s.id} set={s} />)}</ul></section> : null}
        {approved.length > 0 ? (
          <section className="mt-8">
            <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Parents see these</h2>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {approved.map((s) => (
                <li key={s.id} className="flex items-start justify-between gap-4 p-5">
                  <details className="min-w-0 flex-1">
                    <summary className="cursor-pointer text-[16px] font-semibold text-[#131f35]"><bdi>{s.topic}</bdi>, {s.subject} <span className="text-sm font-normal text-[#586478]">{fullDate(s.date)}</span></summary>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] text-[#131f35]">{s.questions.map((q, i) => <li key={i}><span dir="auto" className="block [overflow-wrap:anywhere]">{q.question}</span><span dir="auto" className="block text-sm text-[#1b683e] [overflow-wrap:anywhere]">{q.answer}</span></li>)}</ol>
                  </details>
                  <button type="button" disabled={isPending} onClick={() => { if (window.confirm("Delete these questions? Parents will not see them anymore.")) save(() => deletePractice(s.id), "Questions deleted"); }} className={DELETE}>Delete</button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
