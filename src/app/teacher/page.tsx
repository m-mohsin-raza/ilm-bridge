import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth";
import { getCalendar, getClassPage, getTeacherWeek } from "@/lib/data";
import { todayInPakistan } from "@/lib/register";
import { ClassPageView } from "@/app/teacher/class-page-view";

async function ClassPageData() {
  const [classPage, teacher, { lessons, covers }, { events }] = await Promise.all([getClassPage(), requireTeacher(), getTeacherWeek(), getCalendar("teacher")]);
  await connection();
  const today = todayInPakistan();
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday is 0, as in the timetable
  return <ClassPageView key={teacher.classId} classPage={classPage} teacher={teacher} today={today} lessons={lessons.filter((l) => l.day === weekday)} covers={covers.filter((c) => c.date === today)} hasTimetable={lessons.length > 0} events={events} />;
}

function ClassPageLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1280px] space-y-6 px-[22px] py-8">
      <div className="h-8 w-40 animate-pulse rounded bg-[#e6efff]" />
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-[420px] animate-pulse rounded-[14px] bg-[#f7f9fd]" />
        <div className="hidden space-y-5 md:block">
          <div className="h-64 animate-pulse rounded-[14px] bg-[#f7f9fd]" />
          <div className="h-40 animate-pulse rounded-[14px] bg-[#e6efff]" />
        </div>
      </div>
    </div>
  );
}

export default function ClassPage() {
  return (
    <Suspense fallback={<ClassPageLoading />}>
      <ClassPageData />
    </Suspense>
  );
}
