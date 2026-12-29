"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorCard } from "@/components/error-card";
<<<<<<< HEAD
import { AttendanceCalendar } from "@/components/attendance-calendar";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { deleteStudent, writeMessages } from "@/lib/actions";
=======
import { StudentResults } from "@/components/student-results";
import { writeMessages } from "@/lib/actions";
>>>>>>> e6aabda0e1e4d0d4b2a141ad360181b3489c42b7
import { shortName, WEAK_BELOW } from "@/lib/calculate";
import type { ScanForm, StudentPage } from "@/lib/types";
import { AddRecord } from "./add-record";

function BackArrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

<<<<<<< HEAD
function numberWord(value: number) {
  if (value === 1) return "One";
  if (value === 2) return "Two";
  if (value === 3) return "Three";
  return `${value}`;
}

function DeleteStudent({ student }: { student: StudentPage }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
=======
type Props = { student: StudentPage; className: string; scanForm: ScanForm; isClassTeacher: boolean };
>>>>>>> e6aabda0e1e4d0d4b2a141ad360181b3489c42b7

export function StudentPageView({ student, className, scanForm, isClassTeacher }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [writeFailed, setWriteFailed] = useState(false);
  const lowestTopic = student.topics[0];
  const showHelpPanel = Boolean(lowestTopic && lowestTopic.percent < WEAK_BELOW);
  const weakTopicQuizzes = lowestTopic ? student.quizzes.filter((quiz) => quiz.topic === lowestTopic.topic && quiz.subject === lowestTopic.subject) : [];
  const otherSubjectTopics = lowestTopic
    ? student.topics.filter((topic) => topic.subject === lowestTopic.subject && topic.topic !== lowestTopic.topic)
    : [];
  const firstQuiz = weakTopicQuizzes[0];
  const sameQuizScores = weakTopicQuizzes.every((quiz) => quiz.obtained === firstQuiz?.obtained && quiz.total === firstQuiz?.total);
  const phoneQuizSummary = firstQuiz
    ? `${numberWord(weakTopicQuizzes.length)} ${weakTopicQuizzes.length === 1 ? "quiz" : "quizzes"}, ${firstQuiz.obtained} out of ${firstQuiz.total}${sameQuizScores && weakTopicQuizzes.length > 1 ? " each" : ""}`
    : "";
  const quizScores = weakTopicQuizzes.map((quiz) => `${quiz.obtained} out of ${quiz.total}`).join(" and ");
  const writeLabel = isPending ? "Writing message..." : "Write to parent";

  function writeToParent() {
    setWriteFailed(false);
    startTransition(async () => {
      try {
        const [message] = await writeMessages([student.id]);
        router.push(message ? `/teacher/messages?message=${message.id}` : "/teacher/messages");
      } catch {
        setWriteFailed(true);
      }
    });
  }

  if (writeFailed) {
    return <ErrorCard onRetry={writeToParent} retrying={isPending} text="The message was not written. Check your internet and try again." />;
  }

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-28 md:pb-10">
      <div className="mx-auto max-w-[1280px] px-[22px]">
        <Link href="/teacher" className="hidden items-center pt-6 text-[15px] font-medium text-[#1957d2] hover:underline md:inline-flex">{className}</Link>

        <header className="hidden items-center justify-between gap-6 pb-6 pt-2 md:flex">
          <div>
            <h1 className="text-[32px] font-bold leading-tight text-[#0c2d6f]">{student.name}</h1>
            <p className="mt-2 text-sm text-[#586478]">Roll {student.rollNo}. Parent: {student.parentName}. Prefers {student.language === "ur" ? "Urdu" : "English"}.</p>
          </div>
          {isClassTeacher ? <Button type="button" disabled={isPending || student.topics.length === 0} onClick={writeToParent} className="h-[46px] rounded-[10px] px-5">{writeLabel}</Button> : null}
        </header>

        <header className="flex items-center gap-3 py-5 md:hidden">
          <Link href="/teacher" aria-label={`Back to ${className}`} className="text-[#1957d2]"><BackArrow /></Link>
          <h1 className="truncate text-[26px] font-bold leading-tight text-[#0c2d6f]">{student.name}</h1>
        </header>

        <AddRecord studentId={student.id} studentName={student.name} scanForm={scanForm} />

        {showHelpPanel && lowestTopic ? (
          <section className="mb-6 flex items-center justify-between gap-4 rounded-[16px] bg-[#ffeed3] px-5 py-5 sm:px-6">
            <div className="min-w-0">
              <h2 className="hidden font-semibold text-[#131f35] md:block md:text-lg">{shortName(student.name)} needs help with {lowestTopic.topic}</h2>
              <h2 className="font-semibold text-[#131f35] md:hidden">Needs help with {lowestTopic.topic}</h2>
              <p className="mt-1 hidden text-sm leading-6 text-[#586478] md:block">
                {lowestTopic.topic} quizzes: {quizScores}.{otherSubjectTopics.length > 0 ? ` Other ${lowestTopic.subject} topics are ${otherSubjectTopics.map((topic) => `${topic.percent}%`).join(" and ")}.` : ""}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#586478] md:hidden">{phoneQuizSummary}</p>
            </div>
            <span className="shrink-0 text-[34px] font-bold leading-none text-[#d98a1f] md:text-[48px]">{lowestTopic.percent}%</span>
          </section>
        ) : null}

        <StudentResults student={student} />
        <p className="mt-10 text-sm text-[#586478]">Is something wrong with this student&apos;s details, or has the student left? <Link href="/teacher/requests" className="font-medium text-[#1957d2] hover:underline">Ask the school</Link></p>
      </div>

      {isClassTeacher ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
          <Button type="button" disabled={isPending || student.topics.length === 0} onClick={writeToParent} className="h-[52px] w-full rounded-[10px]">{writeLabel}</Button>
        </div>
      ) : null}
    </main>
  );
}
