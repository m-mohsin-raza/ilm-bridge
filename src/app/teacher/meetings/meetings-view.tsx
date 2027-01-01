"use client";

import { useState, type FormEvent } from "react";
import { Handshake } from "lucide-react";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addMeetings, deleteFreeMeetings, deleteMeeting } from "@/lib/class-actions";
import { MINUTES, type MeetingForm, type TeacherSlot } from "@/lib/meetings";
import { fullDate } from "@/lib/messages";
import { showTime } from "@/lib/timetable";

/** The class teacher offers times, and each parent takes one. */
export function MeetingsView({ className, slots, today }: { className: string; slots: TeacherSlot[]; today: string }) {
  const [form, setForm] = useState<MeetingForm>({ date: "", from: "13:30", to: "15:00", minutes: "10" });
  const { error, isPending, save } = useSave();
  const days = [...new Set(slots.map((s) => s.date))];
  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addMeetings(form), "Parents can choose a time now", () => setForm({ ...form, date: "" }));
  }
  const remove = (s: TeacherSlot) => { if (!s.student || window.confirm(`${s.student} chose this time. Remove it? Please tell the parent.`)) save(() => deleteMeeting(s.id), "Time removed"); };
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[900px]">
        <PageTitle icon={Handshake} tone="green">Parent meetings</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">{className}. Offer times, and every parent chooses one on their page.</p>
        <form onSubmit={submit} noValidate className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
          <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field id="meet-date" label="Day"><Input id="meet-date" type="date" min={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={BOX} /></Field>
            <Field id="meet-from" label="From"><Input id="meet-from" type="time" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} className={BOX} /></Field>
            <Field id="meet-to" label="To"><Input id="meet-to" type="time" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} className={BOX} /></Field>
            <Field id="meet-minutes" label="For each parent"><Select id="meet-minutes" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })}>{MINUTES.map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select></Field>
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Offer these times"}</Button>
        </form>
        {days.map((day) => {
          const own = slots.filter((s) => s.date === day);
          const free = own.filter((s) => !s.student).length;
          return (
            <section key={day} className="mt-5 rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-[19px] font-semibold text-[#131f35]">{fullDate(day)}</h2><p className="text-sm text-[#586478]">{own.length - free} booked, {free} free</p></div>
                {free > 0 ? <button type="button" disabled={isPending} onClick={() => save(() => deleteFreeMeetings(day), "Free times removed")} className={TEXT_BUTTON}>Remove the free times</button> : null}
              </div>
              <ul className="mt-2 divide-y divide-[#e2e6ee]">
                {own.map((s) => (
                  <li key={s.id} className="grid grid-cols-[90px_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-[15px]">
                    <span className="text-[#586478]">{showTime(s.start)}</span>
                    <span className={s.student ? "font-medium text-[#131f35]" : "text-[#586478]"}>{s.student ?? "Free"}</span>
                    <button type="button" disabled={isPending} onClick={() => remove(s)} aria-label={`Remove ${showTime(s.start)}`} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Remove</button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
