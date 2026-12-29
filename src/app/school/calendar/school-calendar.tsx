"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays } from "lucide-react";
import { CalendarView } from "@/components/calendar-view";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_KINDS, EVENT_LABEL, type CalendarEvent, type EventForm, type EventKind } from "@/lib/calendar";
import { deleteCalendarEvent, saveCalendarEvent } from "@/lib/school-actions";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "../form-parts";
import { useSave } from "../use-save";

type Editing = { id: string | null; form: EventForm };

export function SchoolCalendar({ events, today }: { events: CalendarEvent[]; today: string }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const { error, setError, isPending, save } = useSave();
  const open = (next: Editing) => { setError(null); setEditing(next); };
  const add = (from: string) => open({ id: null, form: { title: "", kind: "event", from, to: "", note: "" } });
  const change = (part: Partial<EventForm>) => setEditing((now) => now && { ...now, form: { ...now.form, ...part } });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (editing) save(() => saveCalendarEvent(editing.id, editing.form), "Calendar saved", () => setEditing(null));
  }

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <PageTitle icon={CalendarDays} tone="green">Academic calendar</PageTitle>
            <p className="mt-2 text-sm text-[#586478]">Terms, exams, holidays and meetings of the school year. Every teacher sees them. To tell parents too, send a notice.</p>
          </div>
          <Button type="button" onClick={() => add(today)} className="h-[46px] rounded-[10px] px-5">Add to calendar</Button>
        </div>
        <CalendarView
          events={events}
          today={today}
          onDay={add}
          actions={(e) => (
            <div className="mt-2 flex gap-5">
              <button type="button" disabled={isPending} onClick={() => open({ id: e.id, form: { title: e.title, kind: e.kind, from: e.from, to: e.to, note: e.note } })} className={TEXT_BUTTON}>Edit</button>
              <button type="button" disabled={isPending} onClick={() => { if (window.confirm(`Delete "${e.title}" from the calendar?`)) save(() => deleteCalendarEvent(e.id), "Deleted from the calendar"); }} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button>
            </div>
          )}
        />
        {editing ? null : <ErrorText>{error}</ErrorText>}
      </div>
      <Dialog open={editing !== null} onOpenChange={(isOpen) => { if (!isOpen && !isPending) setEditing(null); }}>
        <DialogContent className="max-h-[92svh] overflow-y-auto rounded-[16px] bg-white p-5 sm:max-w-[520px] md:p-6">
          <DialogTitle className="text-[20px] font-bold text-[#0c2d6f]">{editing?.id ? "Change the calendar" : "Add to the calendar"}</DialogTitle>
          {editing ? (
            <form onSubmit={submit} noValidate>
              <fieldset disabled={isPending} className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Field id="event-title" label="Title"><Input id="event-title" dir="auto" autoComplete="off" maxLength={80} placeholder="Winter holidays" value={editing.form.title} onChange={(e) => change({ title: e.target.value })} className={BOX} /></Field></div>
                <div className="sm:col-span-2"><Field id="event-kind" label="Type"><Select id="event-kind" value={editing.form.kind} onChange={(e) => change({ kind: e.target.value as EventKind })}>{EVENT_KINDS.map((k) => <option key={k} value={k}>{EVENT_LABEL[k]}</option>)}</Select></Field></div>
                <Field id="event-from" label="First day"><Input id="event-from" type="date" value={editing.form.from} onChange={(e) => change({ from: e.target.value })} className={BOX} /></Field>
                <Field id="event-to" label="Last day (empty: one day)"><Input id="event-to" type="date" min={editing.form.from} value={editing.form.to} onChange={(e) => change({ to: e.target.value })} className={BOX} /></Field>
                <div className="sm:col-span-2"><Field id="event-note" label="Note (optional)"><Textarea id="event-note" dir="auto" maxLength={300} value={editing.form.note} onChange={(e) => change({ note: e.target.value })} className="min-h-[80px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field></div>
              </fieldset>
              <ErrorText>{error}</ErrorText>
              <div className="mt-5 flex gap-3">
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
