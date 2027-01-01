import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getMeetings } from "@/lib/data";
import { MeetingsView } from "./meetings-view";

async function MeetingsData() {
  const { teacher, slots, today } = await getMeetings();
  return <MeetingsView key={teacher.classId} className={teacher.className} slots={slots} today={today} />;
}

export default function MeetingsPage() {
  return <Suspense fallback={<LoadingCards />}><MeetingsData /></Suspense>;
}
