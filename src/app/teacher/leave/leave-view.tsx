"use client";

import { useState } from "react";
import { CalendarOff } from "lucide-react";
import { BOX, ErrorText, Field } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { leaveDates, LeaveStatusTag } from "@/components/leave-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerLeaveRequest } from "@/lib/class-actions";
import type { ClassLeave } from "@/lib/leave-data";

function WaitingLeave({ request: r }: { request: ClassLeave }) {
  const [answer, setAnswer] = useState("");
  const { error, isPending, save } = useSave();
  const send = (approve: boolean) => save(() => answerLeaveRequest(r.id, approve, answer), "The parent can see your answer");
  return (
    <li className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
      <h3 className="text-[19px] font-semibold text-[#131f35]">{r.studentName} <span className="text-sm font-normal text-[#586478]">roll {r.rollNo}</span></h3>
      <p className="mt-1 text-[15px] font-medium text-[#131f35]">{leaveDates(r)}</p>
      <p dir="auto" className="mt-2 whitespace-pre-line text-[15px] text-[#3b475c] [overflow-wrap:anywhere]">{r.reason}</p>
      <div className="mt-4"><Field id={`leave-${r.id}`} label="Note for the parent (optional)"><Input id={`leave-${r.id}`} dir="auto" autoComplete="off" maxLength={200} value={answer} onChange={(e) => setAnswer(e.target.value)} className={BOX} /></Field></div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-4 flex gap-3">
        <Button type="button" disabled={isPending} onClick={() => send(true)} className="h-[46px] rounded-[10px] px-6">Approve</Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => send(false)} className="h-[46px] rounded-[10px] px-5 text-[#b02a2d]">Do not approve</Button>
      </div>
    </li>
  );
}

export function LeaveView({ className, requests }: { className: string; requests: ClassLeave[] }) {
  const waiting = requests.filter((r) => r.status === "pending");
  const answered = requests.filter((r) => r.status !== "pending");
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1000px]">
        <PageTitle icon={CalendarOff} tone="green">Leave requests</PageTitle>
        <p className="mb-6 mt-2 text-sm leading-6 text-[#586478]">{className}. Parents ask from their page. Approved days are filled in as leave when you take attendance.</p>
        {waiting.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">No request is waiting.</p> : <ul className="space-y-4">{waiting.map((r) => <WaitingLeave key={r.id} request={r} />)}</ul>}
        {answered.length > 0 ? (
          <section className="mt-8">
            <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Answered</h2>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {answered.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-5 px-5 py-3.5 text-sm">
                  <span className="min-w-0"><span className="block font-medium text-[#131f35]">{r.studentName}, {leaveDates(r)}</span><span dir="auto" className="block text-[#586478] [overflow-wrap:anywhere]">{r.reason}</span>{r.answer ? <span dir="auto" className="block text-[#131f35] [overflow-wrap:anywhere]">{r.answer}</span> : null}</span>
                  <LeaveStatusTag status={r.status} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
