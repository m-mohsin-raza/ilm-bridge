import { PageTitle } from "@/components/icon-tile";
import { Clock } from "lucide-react";
import { Suspense } from "react";
import { TimetableView } from "@/components/timetable-view";
import { getTeacherWeek } from "@/lib/data";
import { fullDate } from "@/lib/messages";
import { DAYS, showTime } from "@/lib/timetable";

async function WeekData() {
  const { lessons, timetable, className, covers } = await getTeacherWeek();
  return (
    <>
      {covers.length > 0 ? (
        <section className="mt-6 rounded-[16px] bg-[#ffeed3] p-5">
          <h2 className="text-[19px] font-semibold text-[#131f35]">Lessons you take for others</h2>
          <ul className="mt-2 space-y-1.5 text-[15px] text-[#131f35]">{covers.map((c) => <li key={`${c.date}-${c.start}`}>{fullDate(c.date)}, {showTime(c.start)}: {c.subject} in {c.className}, for {c.absentName}</li>)}</ul>
        </section>
      ) : null}
      <section className="mt-6">
        <h2 className="text-[19px] font-semibold text-[#131f35]">My lessons</h2>
        {lessons.length === 0 ? <p className="mt-2 text-sm text-[#586478]">The school has not put your lessons in a timetable yet.</p> : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DAYS.map((day, i) => {
              const today = lessons.filter((l) => l.day === i);
              return today.length === 0 ? null : (
                <section key={day} className="rounded-[16px] border border-[#e2e6ee] p-5">
                  <h3 className="font-semibold text-[#131f35]">{day}</h3>
                  <ul className="mt-2 space-y-2 text-[15px]">
                    {today.map((l) => <li key={`${l.start}-${l.className}`} className="flex justify-between gap-3"><span className="text-[#131f35]">{l.subject}, {l.className}</span><span className="shrink-0 text-[#586478]">{showTime(l.start)}</span></li>)}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </section>
      <section className="mt-10">
        <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Week of {className}</h2>
        <TimetableView timetable={timetable} />
      </section>
    </>
  );
}

export default function TimetablePage() {
  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <PageTitle icon={Clock} tone="navy">Timetable</PageTitle>
      <Suspense fallback={<div aria-hidden="true" className="mt-6 h-48 animate-pulse rounded-[16px] bg-[#f7f9fd]" />}><WeekData /></Suspense>
    </main>
  );
}
