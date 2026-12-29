"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { RequestFacts, RequestStatusTag } from "@/components/request-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fullDate } from "@/lib/messages";
import { answerStudentRequest, bringBackForRequest } from "@/lib/school-actions";
import type { SchoolStudent } from "@/lib/student-profile";
import { REASON_LABEL, REASON_SHORT, type StudentRequest } from "@/lib/student-request";
import { BOX, BUTTON_LINK, ErrorText, Field } from "../form-parts";
import { StudentStatusTag } from "../students/student-status-tag";
import { useSave } from "../use-save";

type Waiting = StudentRequest & { similar: SchoolStudent[] };

function WaitingRequest({ request: r }: { request: Waiting }) {
  const { error, setError, isPending, save } = useSave();
  const [answering, setAnswering] = useState<"done" | "declined" | null>(null);
  const [text, setText] = useState("");
  const show = (next: typeof answering) => { setError(null); setAnswering(next); };
  return (
    <li className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[19px] font-semibold text-[#131f35]">{r.name}</h3>
          <p className="mt-0.5 text-sm text-[#586478]">{r.className}. From {r.teacherName}, {fullDate(r.date)}</p>
        </div>
        <span className="rounded-full bg-[#ffeed3] px-3 py-1 text-xs font-medium text-[#8d5406]">{REASON_SHORT[r.reason]}</span>
      </div>
      <p className="mt-3 text-[15px] font-medium text-[#131f35]">{REASON_LABEL[r.reason]}</p>
      <RequestFacts request={r} />

      {r.similar.length > 0 ? (
        <section className="mt-4 rounded-[12px] bg-[#f7f9fd] p-4">
          <h4 className="text-sm font-semibold text-[#131f35]">Already in your records</h4>
          <ul className="mt-1 divide-y divide-[#e2e6ee]">
            {r.similar.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-2.5 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#131f35]">{s.name}, {s.className}, roll {s.rollNo}<StudentStatusTag status={s.status} /></span>
                <span className="flex gap-5 text-sm font-medium">
                  {s.status === "active" ? null : <button type="button" disabled={isPending} onClick={() => save(() => bringBackForRequest(r.id, s.id), `${s.name} is back in ${s.className}`)} className="text-[#1957d2] hover:underline disabled:opacity-50">Bring back to {s.className}</button>}
                  <Link href={`/school/students/${s.id}`} className="text-[#1957d2] hover:underline">Open</Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {r.reason === "take_off" ? null : <Link href={`/school/students/new?request=${r.id}`} className={BUTTON_LINK}>Add as a new student</Link>}
        <Button type="button" variant="outline" disabled={isPending} onClick={() => show("done")} className="h-[46px] rounded-[10px] px-5">I changed the list</Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => show("declined")} className="h-[46px] rounded-[10px] px-5 text-[#b02a2d]">Do not accept</Button>
      </div>
      {answering ? (
        <form onSubmit={(e) => { e.preventDefault(); save(() => answerStudentRequest(r.id, answering, text), "The teacher can see your answer"); }} noValidate className="mt-4 rounded-[12px] bg-[#f7f9fd] p-4">
          <Field id={`answer-${r.id}`} label={answering === "done" ? "Note for the teacher (optional)" : "Why not? The teacher will read this"}><Input id={`answer-${r.id}`} dir="auto" autoComplete="off" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} className={BOX} /></Field>
          <div className="mt-3 flex gap-3">
            <Button type="submit" disabled={isPending} className="h-[42px] rounded-[10px] px-5">{isPending ? "Saving..." : "Send answer"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => show(null)} className="h-[42px] rounded-[10px] px-5">Cancel</Button>
          </div>
        </form>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function RequestsView({ waiting, answered }: { waiting: Waiting[]; answered: StudentRequest[] }) {
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1000px]">
        <PageTitle icon={UserPlus} tone="red">Teacher requests</PageTitle>
        <p className="mb-6 mt-2 text-sm leading-6 text-[#586478]">Teachers cannot change a class list. They ask here when a name is missing or wrong, and you decide.</p>
        {waiting.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">No request is waiting.</p> : <ul className="space-y-4">{waiting.map((r) => <WaitingRequest key={r.id} request={r} />)}</ul>}
        {answered.length > 0 ? (
          <section className="mt-8">
            <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Answered</h2>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {answered.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 px-5 py-3.5">
                  <span className="min-w-0 text-sm"><span className="block font-medium text-[#131f35]">{r.name}, {r.className}</span><span className="block text-[#586478]">{REASON_SHORT[r.reason]}, from {r.teacherName}, {fullDate(r.date)}</span>{r.answer ? <span dir="auto" className="block text-[#131f35] [overflow-wrap:anywhere]">{r.answer}</span> : null}</span>
                  <RequestStatusTag status={r.status} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
