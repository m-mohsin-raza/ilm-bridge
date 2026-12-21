"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorCard } from "@/components/error-card";
import { AttendanceCalendar } from "@/components/attendance-calendar";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { deleteStudent, writeMessages } from "@/lib/actions";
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

  function remove() {
    setFailed(false);
    startTransition(async () => {
      try {
        await deleteStudent(student.id);
        router.replace("/teacher");
      } catch {
        setFailed(true);
      }
    });
  }

  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className="mt-10 text-[15px] font-medium text-[#b02a2d] hover:underline">Delete student</button>;
  }
  return (
    <section aria-labelledby="delete-student" className="mt-10 max-w-[560px] rounded-[16px] border border-[#f0c4c2] p-5">
      <h2 id="delete-student" className="text-lg font-semibold text-[#131f35]">Delete {student.name}?</h2>
      <p className="mt-1 text-[15px] leading-6 text-[#586478]">This deletes all marks, attendance and messages of this student, and the parent&apos;s link stops working. It cannot be undone.</p>
      {failed ? <p role="alert" className="mt-3 text-[15px] text-[#b02a2d]">The student was not deleted. Check your internet and try again.</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" variant="outline" autoFocus disabled={isPending} onClick={() => setAsking(false)} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
        <Button type="button" disabled={isPending} onClick={remove} className="h-[46px] rounded-[10px] bg-[#b02a2d] px-5 text-white hover:bg-[#8f2023]">{isPending ? "Deleting..." : "Delete student"}</Button>
      </div>
    </section>
  );
}

type Props = { student: StudentPage; className: string; scanForm: Pick<ScanForm, "today" | "topics"> };

export function StudentPageView({ student, className, scanForm }: Props) {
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
  const presentDays = student.days.filter((day) => day.status === "present").length;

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
          <Button type="button" disabled={isPending || student.topics.length === 0} onClick={writeToParent} className="h-[46px] rounded-[10px] px-5">{writeLabel}</Button>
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

        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_340px] md:gap-10">
          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-[19px] font-semibold text-[#131f35]">Marks by topic</h2>
              <p className="text-sm text-[#586478]">Average {student.average === null ? "—" : `${student.average}%`}</p>
            </div>
            <div className="space-y-5">
              {student.topics.length === 0 ? <p className="text-sm text-[#586478]">No marks yet.</p> : null}
              {student.topics.map((topic) => <TopicProgressBar key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-[19px] font-semibold text-[#131f35]">Attendance</h2>
              <p className="text-sm text-[#586478]">{presentDays} of {student.days.length} days</p>
            </div>
            <AttendanceCalendar days={student.days} showDateRange />
          </section>
        </div>
        <DeleteStudent student={student} />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
        <Button type="button" disabled={isPending || student.topics.length === 0} onClick={writeToParent} className="h-[52px] w-full rounded-[10px]">{writeLabel}</Button>
      </div>
    </main>
  );
}
