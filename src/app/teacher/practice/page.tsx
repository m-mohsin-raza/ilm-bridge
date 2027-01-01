import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getPractice } from "@/lib/data";
import { PracticeView } from "./practice-view";

async function PracticeData() {
  const { teacher, sets, topics } = await getPractice();
  return <PracticeView key={teacher.classId} className={teacher.className} subjects={teacher.subjects} sets={sets} topics={topics} />;
}

export default function PracticePage() {
  return <Suspense fallback={<LoadingCards />}><PracticeData /></Suspense>;
}
