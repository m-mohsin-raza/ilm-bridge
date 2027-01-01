import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getExams } from "@/lib/data";
import { LoadingCards } from "../../loading-cards";
import { ExamView } from "./exam-view";

async function ExamData({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { exams, classes }] = await Promise.all([params, getExams()]);
  const exam = exams.find((e) => e.id === id);
  if (!exam) notFound();
  return <ExamView exam={exam} classes={classes} />;
}

export default function ExamPage({ params }: PageProps<"/school/exams/[id]">) {
  return <Suspense fallback={<LoadingCards />}><ExamData params={params} /></Suspense>;
}
