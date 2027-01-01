"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardPen } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMISSION_STATUS, showGrade, type Admission } from "@/lib/admission";
import { declineAdmission } from "@/lib/admission-actions";
import { fullDate } from "@/lib/messages";
import { BOX, BUTTON_LINK, ErrorText, Field } from "../form-parts";
import { useSave } from "../use-save";

const capital = (word: string) => word && word[0].toUpperCase() + word.slice(1);

function WaitingForm({ admission: a }: { admission: Admission }) {
  const [reason, setReason] = useState<string | null>(null);
  const { error, isPending, save } = useSave();
  const facts: [string, string][] = [
    ["Girl or boy", capital(a.gender)], ["Date of birth", fullDate(a.dateOfBirth)], ["Previous school", a.previousSchool],
    [`Parent (${a.relation})`, a.parentName], ["Phone", a.parentPhone], ["Address", a.address],
  ];
  return (
    <li className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 dir="auto" className="text-[19px] font-semibold text-[#131f35]">{a.studentName}</h2><p className="mt-0.5 text-sm text-[#586478]">Sent on {fullDate(a.date)}</p></div>
        <span className="rounded-full bg-[#e6efff] px-3 py-1 text-xs font-medium text-[#1448b0]">Wants {showGrade(a.classWanted)}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3">{facts.map(([label, value]) => value ? <div key={label} className="min-w-0"><dt className="text-sm text-[#586478]">{label}</dt><dd dir="auto" className="text-[15px] text-[#131f35] [overflow-wrap:anywhere]">{value}</dd></div> : null)}</dl>
      {a.note ? <p dir="auto" className="mt-4 whitespace-pre-line rounded-[12px] bg-[#f7f9fd] p-4 text-[15px] text-[#131f35] [overflow-wrap:anywhere]">{a.note}</p> : null}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href={`/school/students/new?admission=${a.id}`} className={BUTTON_LINK}>Accept and add student</Link>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => setReason("")} className="h-[46px] rounded-[10px] px-5 text-[#b02a2d]">Do not accept</Button>
      </div>
      {reason !== null ? (
        <form onSubmit={(e) => { e.preventDefault(); save(() => declineAdmission(a.id, reason), "Saved. Please call the parent."); }} noValidate className="mt-4 rounded-[12px] bg-[#f7f9fd] p-4">
          <Field id={`reason-${a.id}`} label="Note for the school (optional). The parent does not see it"><Input id={`reason-${a.id}`} dir="auto" autoComplete="off" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} className={BOX} /></Field>
          <div className="mt-3 flex gap-3">
            <Button type="submit" disabled={isPending} className="h-[42px] rounded-[10px] px-5">{isPending ? "Saving..." : "Save answer"}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setReason(null)} className="h-[42px] rounded-[10px] px-5">Cancel</Button>
          </div>
        </form>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function AdmissionsView({ waiting, answered, isOpen }: { waiting: Admission[]; answered: Admission[]; isOpen: boolean }) {
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1000px]">
        <PageTitle icon={ClipboardPen} tone="navy">Admission forms</PageTitle>
        <p className="mb-6 mt-2 text-sm leading-6 text-[#586478]">{isOpen ? <>Parents can send the form from <Link href="/admission" target="_blank" className="font-medium text-[#1957d2] hover:underline">your school page</Link>. Call the parent before you accept.</> : <>The form is closed. Open it in the <Link href="/school/details" className="font-medium text-[#1957d2] hover:underline">school profile</Link>, under your school page.</>}</p>
        {waiting.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">No form is waiting.</p> : <ul className="space-y-4">{waiting.map((a) => <WaitingForm key={a.id} admission={a} />)}</ul>}
        {answered.length > 0 ? (
          <section className="mt-8">
            <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Answered</h2>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {answered.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 px-5 py-3.5 text-sm">
                  <span className="min-w-0"><span className="block font-medium text-[#131f35]">{a.studentName}, {showGrade(a.classWanted)}</span><span className="block text-[#586478]">{a.parentName}, {a.parentPhone}, {fullDate(a.date)}</span>{a.answer ? <span dir="auto" className="block text-[#131f35] [overflow-wrap:anywhere]">{a.answer}</span> : null}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${a.status === "accepted" ? "bg-[#e1f7e7] text-[#1b683e]" : "bg-[#feebe9] text-[#b02a2d]"}`}>{ADMISSION_STATUS[a.status]}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
