import { Suspense } from "react";
import { getExams } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { ExamsView } from "./exams-view";

async function ExamsData() {
  return <ExamsView {...await getExams()} />;
}

export default function ExamsPage() {
  return <Suspense fallback={<LoadingCards />}><ExamsData /></Suspense>;
}
