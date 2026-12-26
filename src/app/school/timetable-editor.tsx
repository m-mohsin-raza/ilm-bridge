"use client";

import { Input } from "@/components/ui/input";
import type { SchoolTeacher } from "@/lib/school";
import type { Subject } from "@/lib/subjects";
import { clashes, DAYS, emptyPeriod, MAX_PERIODS, showTime, usualDay, type Period, type Taught, type Timetable } from "@/lib/timetable";
import { TEXT_BUTTON } from "./form-parts";

const CELL = "h-9 w-full rounded-[8px] border border-input bg-white px-1.5 text-sm";

type Props = { value: Timetable; onChange: (value: Timetable) => void; taught: Subject[]; mine: Taught; others: Taught[]; teachers: SchoolTeacher[] };

export function TimetableEditor({ value, onChange, taught, mine, others, teachers }: Props) {
  if (value.length === 0) {
    return <button type="button" onClick={() => onChange(usualDay())} className={TEXT_BUTTON}>Add a timetable</button>;
  }
  const change = (index: number, part: Partial<Period>) => onChange(value.map((p, i) => (i === index ? { ...p, ...part } : p)));
  const busy = clashes(mine, others);
  const last = value.at(-1)!;

  return (
    <div>
      <div className="relative overflow-x-auto rounded-[12px] border border-[#e2e6ee]">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-[#f7f9fd] text-[#586478]">
            <tr>
              <th scope="col" className="py-2 pl-3 font-medium">Start</th>
              <th scope="col" className="px-1.5 py-2 font-medium">End</th>
              {DAYS.map((day) => <th key={day} scope="col" className="px-1.5 py-2 font-medium">{day}</th>)}
              <th scope="col" className="px-1.5 py-2 font-medium">Break</th>
              <th scope="col"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {value.map((p, index) => (
              <tr key={index}>
                <td className="py-1.5 pl-3"><Input type="time" aria-label={`Period ${index + 1} starts`} value={p.start} onChange={(e) => change(index, { start: e.target.value })} className={`${CELL} w-[112px] md:text-sm`} /></td>
                <td className="px-1.5 py-1.5"><Input type="time" aria-label={`Period ${index + 1} ends`} value={p.end} onChange={(e) => change(index, { end: e.target.value })} className={`${CELL} w-[112px] md:text-sm`} /></td>
                {p.isBreak ? <td colSpan={DAYS.length} className="px-3 text-[#586478]">Break</td> : DAYS.map((day, d) => (
                  <td key={day} className="px-1.5 py-1.5">
                    <select aria-label={`${day}, period ${index + 1}`} value={p.subjects[d] && taught.includes(p.subjects[d]) ? p.subjects[d] : ""} onChange={(e) => change(index, { subjects: p.subjects.map((s, i) => (i === d ? (e.target.value as Subject) || null : s)) })} className={CELL}>
                      <option value="">—</option>
                      {taught.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                ))}
                <td className="px-1.5 text-center"><input type="checkbox" aria-label={`Period ${index + 1} is a break`} checked={p.isBreak} onChange={(e) => change(index, { isBreak: e.target.checked })} className="size-4 accent-[#1957d2]" /></td>
                <td className="px-3"><button type="button" aria-label={`Remove period ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="font-medium text-[#b02a2d] hover:underline">Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {value.length < MAX_PERIODS ? <button type="button" onClick={() => onChange([...value, emptyPeriod(last.end)])} className={TEXT_BUTTON}>Add a period</button> : null}
        <button type="button" onClick={() => onChange(value.map((p) => ({ ...p, subjects: p.subjects.map(() => p.subjects[0]) })))} className={TEXT_BUTTON}>Copy Monday to every day</button>
        <button type="button" onClick={() => onChange([])} className={TEXT_BUTTON}>Remove the timetable</button>
      </div>
      {busy.length > 0 ? (
        <ul role="status" className="mt-3 space-y-1 rounded-[10px] bg-[#ffeed3] p-3 text-sm text-[#131f35]">
          {busy.slice(0, 5).map((c) => <li key={`${c.teacherId}-${c.day}-${c.start}`}>{teachers.find((t) => t.id === c.teacherId)?.name} is already in {c.className} on {DAYS[c.day]} at {showTime(c.start)}.</li>)}
          {busy.length > 5 ? <li>And {busy.length - 5} more.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
