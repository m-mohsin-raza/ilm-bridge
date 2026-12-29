import { Suspense } from "react";
import { getCalendar } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { SchoolCalendar } from "./school-calendar";

async function CalendarData() {
  return <SchoolCalendar {...await getCalendar("school")} />;
}

export default function SchoolCalendarPage() {
  return <Suspense fallback={<LoadingCards />}><CalendarData /></Suspense>;
}
