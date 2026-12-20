"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AttendanceCalendar } from "@/components/attendance-calendar";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import type { StudentPage } from "@/lib/types";

type StudentMessageAction = (studentId: string) => Promise<void>;

function BackArrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ErrorCard({ onRetry, retrying = false }: { onRetry: () => void; retrying?: boolean }) {
  return (
    <section className="mx-auto max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-8 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-[#131f35]">Something went wrong</h1>
      <p className="mt-2 text-sm text-[#586478]">Your work on this page is still here. Check your internet and try again.</p>
      <Button type="button" onClick={onRetry} disabled={retrying} className="mt-6 h-[46px] rounded-[10px] px-5">Try again</Button>
    </section>
  );
}

function numberWord(value: number) {
  if (value === 1) return "One";
  if (value === 2) return "Two";
  if (value === 3) return "Three";
  return `${value}`;
}

export function StudentPageView({ student, writeOneMessage }: { student: StudentPage; writeOneMessage: StudentMessageAction }) {
  const [isPending, startTransition] = useTransition();
  const [writeFailed, setWriteFailed] = useState(false);
  const lowestTopic = student.topics[0];
  const showHelpPanel = Boolean(lowestTopic && lowestTopic.percent < 50);
  const weakTopicQuizzes = lowestTopic ? student.quizzes.filter((quiz) => quiz.topic === lowestTopic.topic) : [];
  const otherSubjectTopics = lowestTopic
    ? student.topics.filter((topic) => topic.subject === lowestTopic.subject && topic.topic !== lowestTopic.topic)
    : [];
  const firstQuiz = weakTopicQuizzes[0];
  const sameQuizScores = weakTopicQuizzes.every((quiz) => quiz.obtained === firstQuiz?.obtained && quiz.total === firstQuiz?.total);
  const phoneQuizSummary = firstQuiz
    ? `${numberWord(weakTopicQuizzes.length)} ${weakTopicQuizzes.length === 1 ? "quiz" : "quizzes"}, ${firstQuiz.obtained} out of ${firstQuiz.total}${sameQuizScores && weakTopicQuizzes.length > 1 ? " each" : ""}`
    : "";
  const presentDays = student.days.filter((day) => day.status === "present").length;

  function writeToParent() {
    setWriteFailed(false);
    startTransition(async () => {
      try {
        await writeOneMessage(student.id);
      } catch {
        setWriteFailed(true);
      }
    });
  }

  if (writeFailed) {
    return <main className="min-h-svh bg-white px-[22px] py-16"><ErrorCard onRetry={writeToParent} retrying={isPending} /></main>;
  }

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-28 md:pb-10">
      <div className="mx-auto max-w-[1280px] px-[22px]">
        <Link href="/teacher" className="hidden items-center text-sm font-medium text-[#1957d2] hover:underline md:inline-flex">Class 6-A</Link>

        <header className="hidden items-center justify-between gap-6 py-6 md:flex">
          <div>
            <h1 className="text-[32px] font-bold leading-tight text-[#0c2d6f]">{student.name}</h1>
            <p className="mt-2 text-sm text-[#586478]">Roll {student.rollNo}. Parent: {student.parentName}. Prefers {student.language === "ur" ? "Urdu" : "English"}.</p>
          </div>
          <Button type="button" disabled={isPending} onClick={writeToParent} className="h-[46px] rounded-[10px] px-5">Write to parent</Button>
        </header>

        <header className="flex items-center gap-3 py-5 md:hidden">
          <Link href="/teacher" aria-label="Class 6-A" className="text-[#1957d2]"><BackArrow /></Link>
          <h1 className="truncate text-[26px] font-bold leading-tight text-[#0c2d6f]">{student.name}</h1>
        </header>

        {showHelpPanel && lowestTopic ? (
          <section className="mb-6 flex items-center justify-between gap-4 rounded-[16px] bg-[#ffeed3] px-5 py-5 sm:px-6">
            <div className="min-w-0">
              <h2 className="hidden font-semibold text-[#131f35] md:block md:text-lg">{student.name.split(" ")[0]} needs help with {lowestTopic.topic}</h2>
              <h2 className="font-semibold text-[#131f35] md:hidden">Needs help with {lowestTopic.topic}</h2>
              <p className="mt-1 hidden text-sm leading-6 text-[#586478] md:block">
                {lowestTopic.topic} quizzes: {weakTopicQuizzes.map((quiz) => `${quiz.obtained} out of ${quiz.total}`).join(" and ")}. Other {lowestTopic.subject} topics are {otherSubjectTopics.map((topic) => `${topic.percent}%`).join(" and ")}.
              </p>
              <p className="mt-1 text-sm leading-6 text-[#586478] md:hidden">{phoneQuizSummary}</p>
            </div>
            <span className="shrink-0 text-[34px] font-bold leading-none text-[#d98a1f] md:text-[48px]">{lowestTopic.percent}%</span>
          </section>
        ) : null}

        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_340px] md:gap-10">
          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-[19px] font-semibold text-[#131f35]">Marks by topic</h2>
              <p className="text-sm text-[#586478]">Average {student.average === null ? "—" : `${student.average}%`}</p>
            </div>
            <div className="space-y-5">
              {student.topics.map((topic) => <TopicProgressBar key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-[19px] font-semibold text-[#131f35]">Attendance</h2>
              <p className="text-sm text-[#586478]">{presentDays} of {student.days.length} days</p>
            </div>
            <AttendanceCalendar days={student.days} />
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
        <Button type="button" disabled={isPending} onClick={writeToParent} className="h-[52px] w-full rounded-[10px]">Write to parent</Button>
      </div>
    </main>
  );
}
