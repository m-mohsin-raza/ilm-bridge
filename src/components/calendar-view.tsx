"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EVENT_KINDS, EVENT_LABEL, eventDays, eventsOn, monthWeeks, moveMonth, type CalendarEvent, type EventKind } from "@/lib/calendar";
import { fullDate } from "@/lib/messages";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const KIND_COLOUR: Record<EventKind, string> = {
  term: "bg-[#0c2d6f] text-white",
  exam: "bg-[#feebe9] text-[#b02a2d]",
  holiday: "bg-[#e1f7e7] text-[#1b683e]",
  meeting: "bg-[#ffeed3] text-[#8d5406]",
  event: "bg-[#e6efff] text-[#1448b0]",
};
const ARROW = "flex size-10 items-center justify-center rounded-[10px] border border-[#cdd3df] bg-white text-[#131f35] hover:border-[#1957d2]";
const monthName = (month: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export function KindTag({ kind }: { kind: EventKind }) {
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${KIND_COLOUR[kind]}`}>{EVENT_LABEL[kind]}</span>;
}

/** A month at a time, with the list of its events. The school gets buttons on them, teachers only read. */
export function CalendarView({ events, today, actions, onDay }: { events: CalendarEvent[]; today: string; actions?: (event: CalendarEvent) => ReactNode; onDay?: (date: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const list = events.filter((e) => e.from.slice(0, 7) <= month && e.to.slice(0, 7) >= month);
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section aria-label={monthName(month)} className="rounded-[16px] border border-[#e2e6ee] bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 aria-live="polite" className="text-[19px] font-semibold text-[#131f35]">{monthName(month)}</h2>
          <div className="flex gap-2">
            {month === today.slice(0, 7) ? null : <button type="button" onClick={() => setMonth(today.slice(0, 7))} className="px-2 text-sm font-medium text-[#1957d2] hover:underline">This month</button>}
            <button type="button" aria-label="Month before" onClick={() => setMonth(moveMonth(month, -1))} className={ARROW}><ChevronLeft aria-hidden="true" className="size-5" /></button>
            <button type="button" aria-label="Next month" onClick={() => setMonth(moveMonth(month, 1))} className={ARROW}><ChevronRight aria-hidden="true" className="size-5" /></button>
          </div>
        </div>
        <table className="mt-4 w-full table-fixed border-collapse">
          <thead><tr>{DAYS.map((d) => <th key={d} className="pb-2 text-left text-xs font-medium text-[#586478]">{d}</th>)}</tr></thead>
          <tbody>
            {monthWeeks(month).map((week, w) => (
              <tr key={w}>
                {week.map((date, i) => {
                  if (!date) return <td key={i} className="border border-[#e2e6ee] bg-[#f7f9fd]" />;
                  const on = eventsOn(events, date);
                  const number = <span className={`inline-flex size-7 items-center justify-center rounded-full text-sm ${date === today ? "bg-[#1957d2] font-semibold text-white" : "text-[#131f35]"}`}>{Number(date.slice(8))}</span>;
                  return (
                    <td key={i} className="h-16 border border-[#e2e6ee] p-1 align-top md:h-[92px]">
                      {onDay ? <button type="button" aria-label={`Add something on ${fullDate(date)}`} onClick={() => onDay(date)} className="rounded-full hover:bg-[#e6efff]">{number}</button> : number}
                      <ul className="mt-0.5 space-y-0.5">
                        {on.slice(0, 2).map((e) => (
                          <li key={e.id} title={`${EVENT_LABEL[e.kind]}: ${e.title}`} className={`truncate rounded-[4px] px-1 text-[11px] leading-[18px] ${KIND_COLOUR[e.kind]}`}>
                            <span className="hidden md:inline">{e.title}</span><span className="md:hidden">{EVENT_LABEL[e.kind]}</span>
                          </li>
                        ))}
                        {on.length > 2 ? <li className="px-1 text-[11px] text-[#586478]">{on.length - 2} more</li> : null}
                      </ul>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-4 flex flex-wrap gap-2">{EVENT_KINDS.map((k) => <li key={k}><KindTag kind={k} /></li>)}</ul>
      </section>
      <section className="rounded-[16px] border border-[#e2e6ee] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#131f35]">In {monthName(month)}</h2>
        {list.length === 0 ? <p className="mt-2 text-sm text-[#586478]">Nothing in this month.</p> : (
          <ul className="mt-1 divide-y divide-[#e2e6ee]">
            {list.map((e) => (
              <li key={e.id} className="py-3.5 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <h3 dir="auto" className="min-w-0 font-medium text-[#131f35] [overflow-wrap:anywhere]">{e.title}</h3>
                  <KindTag kind={e.kind} />
                </div>
                <p className="mt-0.5 text-sm text-[#586478]">{eventDays(e)}</p>
                {e.note ? <p dir="auto" className="mt-1 whitespace-pre-line text-sm text-[#131f35] [overflow-wrap:anywhere]">{e.note}</p> : null}
                {actions?.(e)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
