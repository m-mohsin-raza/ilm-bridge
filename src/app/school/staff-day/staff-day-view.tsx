"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { leaveDates, LeaveStatusTag } from "@/components/leave-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STAFF_STATUS, type OpenLesson, type StaffStatus } from "@/lib/cover";
import type { StaffDay, StaffLeave } from "@/lib/staff-day-data";
import { answerTeacherLeave, saveStaffAttendance, setSubstitute } from "@/lib/staff-day-actions";
import { showTime } from "@/lib/timetable";
import { BOX, ErrorText, Field, Select } from "../form-parts";
import { useSave } from "../use-save";

type Person = { id: string; name: string; title: string };
type Props = StaffDay & { date: string; today: string; closed: string | null; staff: Person[] };
const CARD = "rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6";
const CHOSEN: Record<StaffStatus, string> = {
  present: "border-[#1b683e] bg-[#1b683e] text-white", late: "border-[#8d5406] bg-[#8d5406] text-white",
  absent: "border-[#b02a2d] bg-[#b02a2d] text-white", leave: "border-[#0c2d6f] bg-[#0c2d6f] text-white",
};

function LeaveRequest({ request: r }: { request: StaffLeave }) {
  const [answer, setAnswer] = useState("");
  const { error, isPending, save } = useSave();
  const send = (approve: boolean) => save(() => answerTeacherLeave(r.id, approve, answer), `${r.staffName} can see your answer`);
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 text-[15px] text-[#131f35]"><span className="font-semibold">{r.staffName}</span>, {leaveDates(r)}</p>
        <LeaveStatusTag status={r.status} />
      </div>
      <p dir="auto" className="mt-1 text-sm text-[#586478] [overflow-wrap:anywhere]">{r.reason}{r.answer ? <span className="block text-[#131f35]">{r.answer}</span> : null}</p>
      {r.status === "pending" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Input aria-label={`Note for ${r.staffName} (optional)`} placeholder="Note (optional)" autoComplete="off" maxLength={200} value={answer} onChange={(e) => setAnswer(e.target.value)} className={`${BOX} sm:w-[260px]`} />
          <Button type="button" disabled={isPending} onClick={() => send(true)} className="h-[46px] rounded-[10px] px-5">Approve</Button>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => send(false)} className="h-[46px] rounded-[10px] px-5 text-[#b02a2d]">Do not approve</Button>
        </div>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function StaffDayView({ date, today, closed, staff, statuses, saved, lessons, requests }: Props) {
  const router = useRouter();
  const [marks, setMarks] = useState<Record<string, StaffStatus>>(statuses);
  const { error, isPending, save } = useSave();
  const name = (id: string) => staff.find((s) => s.id === id)?.name ?? "Somebody";
  const future = date > today;
  const changed = staff.some((s) => marks[s.id] !== statuses[s.id]);

  function choose(lesson: OpenLesson, teacherId: string) {
    save(() => setSubstitute(date, { classId: lesson.classId, start: lesson.start, absentId: lesson.absentId }, teacherId || null), teacherId ? `${name(teacherId)} takes this lesson` : "Substitute removed");
  }

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageTitle icon={UserCheck} tone="green">Staff attendance</PageTitle>
            <p className="mt-2 text-sm text-[#586478]">Who is here, who asked for leave, and who takes the lessons of somebody who is away.</p>
          </div>
          <div className="w-full sm:w-[190px]"><Field id="staff-date" label="Day"><Input id="staff-date" type="date" value={date} onChange={(e) => { if (e.target.value) router.push(`/school/staff-day?date=${e.target.value}`); }} className={BOX} /></Field></div>
        </div>
        <ErrorText>{error}</ErrorText>
        {closed ? <p className="mb-4 rounded-[12px] bg-[#ffeed3] p-4 text-[15px] text-[#131f35]">No school on this day: {closed}.</p> : null}

        <div className="grid items-start gap-5 xl:grid-cols-2">
          <section className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[19px] font-semibold text-[#131f35]">Attendance</h2>
              {future || staff.length === 0 ? null : <button type="button" disabled={isPending} onClick={() => setMarks({ ...Object.fromEntries(staff.map((s) => [s.id, "present" as const])), ...marks })} className="text-sm font-medium text-[#1957d2] hover:underline">The rest are present</button>}
            </div>
            {future ? <p className="mt-2 text-sm text-[#586478]">This day has not come yet. You can already choose substitutes for approved leave.</p> : (
              <>
                <ul className="mt-3 divide-y divide-[#e2e6ee]">
                  {staff.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
                      <span className="min-w-0"><span className="block text-[15px] font-medium text-[#131f35]">{s.name}</span><span className="block text-[13px] text-[#586478]">{s.title}</span></span>
                      <span className="flex gap-1.5">
                        {(Object.keys(STAFF_STATUS) as StaffStatus[]).map((status) => <button key={status} type="button" aria-label={`${s.name}: ${STAFF_STATUS[status]}`} aria-pressed={marks[s.id] === status} disabled={isPending} onClick={() => setMarks({ ...marks, [s.id]: status })} className={`h-9 rounded-[8px] border px-2.5 text-[13px] font-semibold ${marks[s.id] === status ? CHOSEN[status] : "border-[#cdd3df] bg-white text-[#586478]"}`}>{STAFF_STATUS[status]}</button>)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button type="button" disabled={isPending || Object.keys(marks).length === 0 || (saved && !changed)} onClick={() => save(() => saveStaffAttendance(date, marks), "Staff attendance saved")} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save attendance"}</Button>
              </>
            )}
          </section>

          <div className="space-y-5">
            <section className={CARD}>
              <h2 className="text-[19px] font-semibold text-[#131f35]">Lessons without a teacher</h2>
              {changed ? <p className="mt-2 text-sm text-[#8d5406]">Save the attendance first to see the right lessons.</p> : lessons.length === 0 ? <p className="mt-2 text-sm text-[#586478]">None on this day.</p> : (
                <ul className="mt-3 divide-y divide-[#e2e6ee]">
                  {lessons.map((l) => {
                    const id = `cover-${l.classId}-${l.start}`;
                    return (
                      <li key={`${id}-${l.absentId}`} className="grid items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                        <label htmlFor={id} className="text-[15px] text-[#131f35]"><span className="block font-medium">{showTime(l.start)}, {l.className}</span><span className="block text-sm text-[#586478]">{l.subject}, for {name(l.absentId)}</span></label>
                        <Select id={id} disabled={isPending} value={l.substituteId ?? ""} onChange={(e) => choose(l, e.target.value)}>
                          <option value="">{l.free.length === 0 ? "Nobody is free" : "Choose a substitute"}</option>
                          {l.free.map((t) => <option key={t} value={t}>{name(t)}</option>)}
                        </Select>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <section className={CARD}>
              <h2 className="text-[19px] font-semibold text-[#131f35]">Leave requests of the staff</h2>
              {requests.length === 0 ? <p className="mt-2 text-sm text-[#586478]">No requests yet. Teachers ask from their own portal.</p> : <ul className="mt-3 divide-y divide-[#e2e6ee]">{[...requests.filter((r) => r.status === "pending"), ...requests.filter((r) => r.status !== "pending")].map((r) => <LeaveRequest key={r.id} request={r} />)}</ul>}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
