"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { momentInPakistan } from "@/lib/messages";
import { FINISHED, KEEP, planMoves, suggestChoices, type MoveClass, type MoveStudent } from "@/lib/next-class";
import { moveToNextClass, undoLastMove } from "@/lib/next-class-actions";
import type { LastMove } from "@/lib/next-class-data";
import { ErrorText, Select } from "../form-parts";
import { useSave } from "../use-save";

const SMALL = "h-[46px] rounded-[10px] px-6";
const people = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

/** At the end of the year: every class goes up, except the students who repeat. */
export function NextClassView({ classes, students, last }: { classes: MoveClass[]; students: MoveStudent[]; last: LastMove | null }) {
  const [choices, setChoices] = useState(() => suggestChoices(classes));
  const [stays, setStays] = useState<string[]>([]);
  const [asking, setAsking] = useState<"move" | "undo" | null>(null);
  const { error, isPending, save } = useSave();
  const rows = planMoves(students, choices, stays);
  const count = (result: string) => rows.filter((r) => r.result === result).length;
  const newRolls = rows.filter((r) => r.result === "moved" && students.find((s) => s.id === r.id)?.rollNo !== r.roll).length;
  const not = classes.filter((c) => choices[c.id] === KEEP && students.some((s) => s.classId === c.id));

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <Link href="/school/students" className="text-[15px] font-medium text-[#1957d2] hover:underline">All students</Link>
        <div className="mt-2"><PageTitle icon={ArrowUpRight} tone="navy">Move to the next class</PageTitle></div>
        <p className="mb-6 mt-2 max-w-[760px] text-sm text-[#586478]">Use this once, at the end of the school year. Every student starts the new class with empty marks and attendance. The old ones stay saved for the report cards. Parents keep the same link.</p>

        {last ? (
          <section className="mb-5 rounded-[16px] bg-[#ffeed3] p-5">
            <p className="text-[15px] text-[#131f35]">The last move was on {momentInPakistan(last.at, "en").day}, with {people(last.students)}.</p>
            {asking === "undo" ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className="w-full text-[15px] text-[#131f35]">This puts all of them back in their old classes with their old roll numbers.</p>
                <Button type="button" disabled={isPending} onClick={() => save(() => undoLastMove(last.batch), "Everyone is back in the old class", () => setAsking(null))} className={SMALL}>{isPending ? "Undoing..." : "Yes, undo it"}</Button>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setAsking(null)} className={SMALL}>Cancel</Button>
              </div>
            ) : <button type="button" disabled={isPending} onClick={() => setAsking("undo")} className="mt-1 text-sm font-medium text-[#1448b0] hover:underline">Undo this move</button>}
          </section>
        ) : null}

        {students.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">There are no students to move.</p> : (
          <>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {classes.map((c) => {
                const own = students.filter((s) => s.classId === c.id);
                const repeating = own.filter((s) => stays.includes(s.id)).length;
                return (
                  <li key={c.id} className="px-5 py-4">
                    <div className="grid items-center gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,1fr)_280px]">
                      <label htmlFor={`next-${c.id}`}><span className="block font-semibold text-[#131f35]">{c.name}</span><span className="block text-sm text-[#586478]">{people(own.length)}{repeating > 0 ? `, ${repeating} stay in this class` : ""}</span></label>
                      <Select id={`next-${c.id}`} disabled={isPending || own.length === 0} value={choices[c.id]} onChange={(e) => setChoices({ ...choices, [c.id]: e.target.value })}>
                        <option value={KEEP}>Do not move this class</option>
                        {classes.filter((o) => o.id !== c.id).map((o) => <option key={o.id} value={o.id}>Goes to {o.name}</option>)}
                        <option value={FINISHED}>Finishes school</option>
                      </Select>
                    </div>
                    {own.length > 0 && choices[c.id] !== KEEP ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-medium text-[#1957d2]">Choose who stays in {c.name}</summary>
                        <div className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                          {own.map((s) => <label key={s.id} className="flex items-center gap-2 text-[15px] text-[#131f35]"><input type="checkbox" disabled={isPending} checked={stays.includes(s.id)} onChange={(e) => setStays(e.target.checked ? [...stays, s.id] : stays.filter((id) => id !== s.id))} className="size-4 shrink-0 accent-[#1957d2]" />{s.rollNo}. {s.name}</label>)}
                        </div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {not.length > 0 ? <p className="mt-4 rounded-[12px] bg-[#ffeed3] p-4 text-[15px] text-[#131f35]">{not.map((c) => c.name).join(", ")} {not.length === 1 ? "does" : "do"} not move. If the next class is missing, <Link href="/school" className="font-medium text-[#1448b0] underline">add it on the Classes page</Link> first.</p> : null}

            <section className="mt-5 rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
              <p className="text-[15px] text-[#131f35]">{people(count("moved"))} go to a new class, {count("stayed")} stay in the same class, and {count("finished")} finish school.{newRolls > 0 ? ` ${people(newRolls)} get a new roll number, because theirs is already used in the new class.` : ""}</p>
              {asking === "move" ? (
                <div className="mt-4 rounded-[12px] bg-[#ffeed3] p-4">
                  <p className="text-[15px] text-[#131f35]">Are all marks and remarks of this year finished? You can undo the move, but the best time to undo is right away.</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Button type="button" disabled={isPending} onClick={() => save(() => moveToNextClass({ choices, stays, count: rows.length }), "Everyone is in the next class now", () => setAsking(null))} className={SMALL}>{isPending ? "Moving..." : `Move ${people(rows.length)} now`}</Button>
                    <Button type="button" variant="outline" disabled={isPending} onClick={() => setAsking(null)} className={SMALL}>Not now</Button>
                  </div>
                </div>
              ) : <Button type="button" disabled={isPending || rows.length === 0} onClick={() => setAsking("move")} className={`${SMALL} mt-4`}>Move to the next class</Button>}
            </section>
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </main>
  );
}
