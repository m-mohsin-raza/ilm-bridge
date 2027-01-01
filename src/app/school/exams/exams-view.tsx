"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { writeExam } from "@/lib/exam-actions";
import type { ExamForm, SchoolExam } from "@/lib/exams";
import { fullDate } from "@/lib/messages";
import { BOX, ErrorText, Field } from "../form-parts";
import { useSave } from "../use-save";

export function ExamFields({ form, onChange, disabled }: { form: ExamForm; onChange: (form: ExamForm) => void; disabled: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <Field id="exam-name" label="Name"><Input id="exam-name" autoComplete="off" maxLength={60} placeholder="Mid-term 2027" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} className={BOX} /></Field>
      <Field id="exam-from" label="First day"><Input id="exam-from" type="date" value={form.from} onChange={(e) => onChange({ ...form, from: e.target.value })} className={BOX} /></Field>
      <Field id="exam-to" label="Last day"><Input id="exam-to" type="date" min={form.from} value={form.to} onChange={(e) => onChange({ ...form, to: e.target.value })} className={BOX} /></Field>
    </fieldset>
  );
}

export const examState = (e: SchoolExam) => (e.resultsOut ? "Parents see the results" : e.datesOut ? "Parents see the date sheet" : "Only the school and teachers see it");

export function ExamsView({ exams }: { exams: SchoolExam[] }) {
  const router = useRouter();
  const [form, setForm] = useState<ExamForm>({ name: "", from: "", to: "" });
  const { error, isPending, save } = useSave();
  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => writeExam(null, form), "Exam added. Now make the date sheet.", ({ id }) => router.push(`/school/exams/${id}`));
  }
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <PageTitle icon={ClipboardList} tone="blue">Exams</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">Make the date sheet, teachers type the marks, then show the results to parents and print the result cards of a whole class.</p>
        <form onSubmit={submit} noValidate className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
          <h2 className="mb-4 text-[19px] font-semibold text-[#131f35]">Add an exam</h2>
          <ExamFields form={form} onChange={setForm} disabled={isPending} />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Adding..." : "Add exam"}</Button>
        </form>
        {exams.length === 0 ? null : (
          <ul className="mt-6 divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
            {exams.map((e) => (
              <li key={e.id}>
                <Link href={`/school/exams/${e.id}`} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f7f9fd]">
                  <span className="min-w-0"><span className="block font-semibold text-[#131f35] [overflow-wrap:anywhere]">{e.name}</span><span className="block text-sm text-[#586478]">{fullDate(e.from)} to {fullDate(e.to)}, {new Set(e.papers.map((p) => p.classId)).size} classes</span></span>
                  <span className="text-sm text-[#586478]">{examState(e)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
