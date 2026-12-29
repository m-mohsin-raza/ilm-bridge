import { Suspense } from "react";
import { CalendarDays } from "lucide-react";
import { LoadingCards } from "@/app/school/loading-cards";
import { CalendarView } from "@/components/calendar-view";
import { PageTitle } from "@/components/icon-tile";
import { getCalendar } from "@/lib/data";

async function CalendarData() {
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1280px]">
        <PageTitle icon={CalendarDays} tone="green">Academic calendar</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">Terms, exams, holidays and meetings from the school.</p>
        <CalendarView {...await getCalendar("teacher")} />
      </div>
    </main>
  );
}

export default function TeacherCalendarPage() {
  return <Suspense fallback={<LoadingCards />}><CalendarData /></Suspense>;
}
