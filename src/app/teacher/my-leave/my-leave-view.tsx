"use client";

import { useState, type FormEvent } from "react";
import { Plane } from "lucide-react";
import { BOX, ErrorText, Field, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { leaveDates, LeaveStatusTag } from "@/components/leave-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Leave } from "@/lib/leave";
import { askForOwnLeave, takeBackLeave } from "@/lib/staff-day-actions";

/** A teacher asks the school for leave. */
export function MyLeaveView({ requests, today }: { requests: Leave[]; today: string }) {
  const empty = { from: today, to: "", reason: "" };
  const [form, setForm] = useState(empty);
  const { error, isPending, save } = useSave();
  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => askForOwnLeave(form), "The school can see your request", () => setForm(empty));
  }
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[900px]">
        <PageTitle icon={Plane} tone="amber">My leave</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">Ask the school for leave. When it is approved, the school can choose who takes your lessons.</p>
        <form onSubmit={submit} noValidate className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
          <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Field id="my-from" label="First day"><Input id="my-from" type="date" min={today} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} className={BOX} /></Field>
            <Field id="my-to" label="Last day (empty for one day)"><Input id="my-to" type="date" min={form.from || today} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} className={BOX} /></Field>
            <div className="sm:col-span-2"><Field id="my-reason" label="Reason"><Textarea id="my-reason" dir="auto" maxLength={300} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="min-h-[84px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field></div>
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Sending..." : "Ask for leave"}</Button>
        </form>
        {requests.length > 0 ? (
          <ul className="mt-6 divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
            {requests.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-5 px-5 py-4">
                <span className="min-w-0 text-[15px] text-[#131f35]"><span className="block font-medium">{leaveDates(r)}</span><span dir="auto" className="block text-sm text-[#586478] [overflow-wrap:anywhere]">{r.reason}</span>{r.answer ? <span dir="auto" className="block text-sm [overflow-wrap:anywhere]">School: {r.answer}</span> : null}</span>
                <span className="flex shrink-0 flex-col items-end gap-2"><LeaveStatusTag status={r.status} />{r.status === "pending" ? <button type="button" disabled={isPending} onClick={() => save(() => takeBackLeave(r.id), "Request taken back")} className={TEXT_BUTTON}>Take back</button> : null}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </main>
  );
}
