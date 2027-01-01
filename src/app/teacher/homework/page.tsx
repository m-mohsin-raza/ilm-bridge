import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getHomework } from "@/lib/data";
import { todayInPakistan } from "@/lib/register";
import { HomeworkView } from "./homework-view";

async function HomeworkData() {
  const { teacher, homework } = await getHomework();
  return <HomeworkView key={teacher.classId} className={teacher.className} subjects={teacher.subjects} homework={homework} today={todayInPakistan()} />;
}

export default function HomeworkPage() {
  return <Suspense fallback={<LoadingCards />}><HomeworkData /></Suspense>;
}
