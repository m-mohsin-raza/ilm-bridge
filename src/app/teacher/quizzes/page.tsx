import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getQuizzes } from "@/lib/data";
import { todayInPakistan } from "@/lib/register";
import { QuizzesView } from "./quizzes-view";

async function QuizzesData() {
  const { teacher, quizzes } = await getQuizzes();
  return <QuizzesView key={teacher.classId} className={teacher.className} subjects={teacher.subjects} quizzes={quizzes} today={todayInPakistan()} />;
}

export default function QuizzesPage() {
  return <Suspense fallback={<LoadingCards />}><QuizzesData /></Suspense>;
}
