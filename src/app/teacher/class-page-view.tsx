"use client";

import { closedOn, type CalendarEvent } from "@/lib/calendar";
import { ComingUp } from "@/components/coming-up";
import { PageTitle } from "@/components/icon-tile";
import { useState } from "react";
import Link from "next/link";
import { BookOpen, CalendarCheck, ClipboardCheck, Clock, GraduationCap, LayoutDashboard, LifeBuoy, MessageSquareText, TrendingUp, TriangleAlert, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { ClassPicker } from "@/app/teacher/class-picker";
import { WeeklyCheckPanel } from "@/app/teacher/weekly-check-panel";
import { Button } from "@/components/ui/button";
import { TrendChart } from "@/components/charts";
import { AsTable, BarList, Card, Empty, StatTiles, StatusBar, StatusLegend, type Stat } from "@/components/dashboard";
import { StatusTag } from "@/components/status-tag";
import { WriteMessagesPanel } from "@/components/write-messages-panel";
import type { Cover } from "@/lib/staff-day-data";
import type { Teacher } from "@/lib/auth";
import { attendancePercent, attendanceTrend, percent } from "@/lib/calculate";
import { longDate, shortDate } from "@/lib/messages";
import { showTime, type Lesson } from "@/lib/timetable";
import type { ClassPage } from "@/lib/types";

function CameraMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path d="M3 6.5h3l1.2-2h5.6l1.2 2h3v9H3v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="10" cy="11" r="2.8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function ScanLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/teacher/scan"
      className={`inline-flex h-[46px] items-center justify-center gap-2 rounded-[10px] bg-[#1957d2] px-5 text-sm font-semibold text-white hover:bg-[#1448b0] ${className}`}
    >
      <CameraMark />
      Scan register
    </Link>
  );
}

function RequestLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/teacher/requests"
      className={`inline-flex h-[46px] items-center justify-center gap-2 rounded-[10px] border border-[#cdd3df] bg-white px-5 text-sm font-semibold text-[#131f35] hover:bg-[#f7f9fd] ${className}`}
    >
      <UserPlus aria-hidden="true" className="size-[18px] text-[#8d5406]" />
      Request a student
    </Link>
  );
}

function WeakTopic({ student }: { student: ClassPage["students"][number] }) {
  const [weakest] = student.weakTopics;
  if (!weakest) return <span className="text-[#586478]">None</span>;
  return <span>{weakest.topic}{student.weakTopics.length > 1 ? ` and ${student.weakTopics.length - 1} more` : ""}</span>;
}

function AttendanceBars({ days }: { days: ClassPage["students"][number]["days"] }) {
  return (
    <div className="flex items-center gap-[3px] whitespace-nowrap" role="img" aria-label={`${days.filter((day) => day.status === "present").length} of ${days.length} days present`}>
      {days.map((day) => {
        const color = day.status === "present" ? "bg-[#9fdcb4]" : day.status === "absent" ? "bg-[#b02a2d]" : "bg-[#e9b45c]";
        return <span key={day.date} title={`${day.date}: ${day.status}`} className={`h-[22px] w-[4px] shrink-0 rounded-[2px] ${color}`} />;
      })}
    </div>
  );
}

function StudentTable({ students }: { students: ClassPage["students"] }) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto rounded-[14px] border border-[#e2e6ee] bg-white">
      <table className="w-full min-w-[700px] border-collapse text-left text-sm">
        <thead className="bg-[#f7f9fd] text-xs font-medium text-[#586478]">
          <tr>
            <th className="px-4 py-3">Student</th>
            <th className="px-4 py-3">Last 25 school days</th>
            <th className="px-4 py-3">Average</th>
            <th className="px-4 py-3">Weak topic</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e2e6ee]">
          {students.map((student) => (
            <tr
              key={student.id}
              onClick={() => router.push(`/teacher/students/${student.id}`)}
              className="cursor-pointer text-[#131f35] hover:bg-[#f7f9fd]"
            >
              <td className="whitespace-nowrap px-4 py-3 font-medium">
                <Link href={`/teacher/students/${student.id}`} onClick={(event) => event.stopPropagation()} className="hover:underline">{student.name}</Link>
              </td>
              <td className="px-4 py-3"><AttendanceBars days={student.days} /></td>
              <td className="whitespace-nowrap px-4 py-3">{student.average === null ? "—" : `${student.average}%`}</td>
              <td className="whitespace-nowrap px-4 py-3"><WeakTopic student={student} /></td>
              <td className="px-4 py-3"><StatusTag status={student.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AttendanceLegend() {
  const items = [
    { label: "Present", color: "bg-[#9fdcb4]" },
    { label: "Absent", color: "bg-[#b02a2d]" },
    { label: "Leave", color: "bg-[#e9b45c]" },
  ];
  return (
    <div className="flex items-center gap-4 text-xs text-[#586478]">
      {items.map((item) => <span key={item.label} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className={`size-2.5 rounded-[2px] ${item.color}`} />{item.label}</span>)}
    </div>
  );
}

function WeakestTopics({ classPage }: { classPage: ClassPage }) {
  return (
    <Card title="Weakest topics" note="Students below 50%" icon={LifeBuoy} tone="red">
      <ul className="divide-y divide-[#e2e6ee]">
        {classPage.weakestTopics.length === 0 ? <li className="text-sm text-[#586478]">None</li> : null}
        {classPage.weakestTopics.map((item) => (
          <li key={`${item.subject}-${item.topic}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div>
              <p className="text-sm font-medium text-[#131f35]">{item.topic}</p>
              <p className="mt-1 text-xs text-[#586478]">{item.students.join(", ")}</p>
            </div>
            <span className="text-sm font-semibold text-[#b02a2d]">{item.students.length}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MessagesPanel({ classPage }: { classPage: ClassPage }) {
  const router = useRouter();
  const { messagesToReview, absentToReview, parentsToTalk, toWrite } = classPage;
  return (
    <div className="space-y-4">
      {parentsToTalk > 0 ? (
        <section className="rounded-[16px] bg-[#ffeed3] p-5">
          <p className="font-semibold text-[#131f35]">{parentsToTalk === 1 ? "1 parent wants" : `${parentsToTalk} parents want`} to talk to you</p>
          <Link href="/teacher/messages?show=talk" className="mt-1 inline-block text-[15px] font-medium text-[#1448b0] hover:underline">Open messages</Link>
        </section>
      ) : null}
      {messagesToReview > 0 ? (
        <Link href="/teacher/messages" className="block rounded-[16px] bg-[#e6efff] p-5 text-[#131f35] hover:bg-[#dce8ff]">
          <p className="font-semibold">{messagesToReview} {messagesToReview === 1 ? "message" : "messages"} to review</p>
          <p className="mt-1 text-sm text-[#586478]">
            {absentToReview} absent, {messagesToReview - absentToReview} progress. Nothing is sent until you approve.
          </p>
          <span className="mt-3 inline-block text-sm font-medium text-[#1448b0]">Review messages</span>
        </Link>
      ) : null}
      {toWrite.length > 0 ? (
        <WriteMessagesPanel
          studentIds={toWrite}
          onWritten={(messages) => router.push(messages[0] ? `/teacher/messages?message=${messages[0].id}` : "/teacher/messages")}
        />
      ) : null}
      {messagesToReview === 0 && parentsToTalk === 0 && toWrite.length === 0 ? (
        <Link href="/teacher/messages" className="block rounded-[16px] bg-[#e6efff] p-5 text-[#131f35] hover:bg-[#dce8ff]">
          <p className="font-semibold">No messages to review</p>
          <span className="mt-2 inline-block text-sm font-medium text-[#1448b0]">See messages</span>
        </Link>
      ) : null}
      <WeeklyCheckPanel weeklyCheck={classPage.weeklyCheck} />
    </div>
  );
}

function PhoneStudentList({ students }: { students: ClassPage["students"] }) {
  return (
    <ul className="divide-y divide-[#e2e6ee]">
      {students.map((student) => (
        <li key={student.id}>
          <Link href={`/teacher/students/${student.id}`} className="flex items-center justify-between gap-3 py-3.5">
            <span className="min-w-0">
              <span className="block truncate font-semibold text-[#131f35]">{student.name}</span>
              <span className="mt-1 block truncate text-sm text-[#586478]"><WeakTopic student={student} /></span>
            </span>
            <StatusTag status={student.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  classPage: ClassPage;
  teacher: Pick<Teacher, "name" | "classId" | "classes" | "isClassTeacher" | "subjects">;
  today: string;
  lessons: Lesson[]; // only today's
  covers: Cover[]; // today's lessons of somebody who is away
  hasTimetable: boolean;
  events: CalendarEvent[];
};

export function ClassPageView({ classPage, teacher: { name, classId, classes, isClassTeacher, subjects }, today, lessons, covers, hasTimetable, events }: Props) {
  const canScan = isClassTeacher || subjects.length > 0;
  const [showAllStudents, setShowAllStudents] = useState(false);
  const { students } = classPage;
  const closed = closedOn(events, today);
  const isEmpty = students.length === 0;
  const needAttention = students.filter((student) => student.status !== "on_track");
  const atRisk = students.filter((student) => student.status === "at_risk").length;
  const phoneStudents = showAllStudents ? students : needAttention;
  const showAllLabel = showAllStudents ? "Show fewer students" : students.length === 1 ? "Show the class list" : `Show all ${students.length} students`;
  const tableStudents = showAllStudents ? students : students.slice(0, 10);
  // A student who was added after that day is not counted as missing.
  const markedCount = students.filter((student) => student.days.some((day) => day.date === classPage.lastDate)).length;
  const average = percent(students.reduce((sum, s) => sum + (s.average ?? 0), 0), students.filter((s) => s.average !== null).length * 100);
  const attendance = attendancePercent(students.flatMap((s) => s.days));
  const trend = attendanceTrend(students).map((d) => ({ label: shortDate(d.date), value: d.percent, note: `${d.present} of ${d.marked} present` }));
  const marks = classPage.subjects.map((s) => ({ label: s.subject, value: s.percent }));

  const stats: Stat[] = [
    { label: "Students", value: String(students.length), note: classPage.className, icon: GraduationCap, tone: "navy" },
    { label: "Last attendance", value: classPage.lastDate ? `${classPage.presentCount} of ${markedCount}` : "—", note: classPage.lastDate ? `present on ${shortDate(classPage.lastDate)}` : "Not taken yet", icon: CalendarCheck, tone: "green" },
    { label: "Attendance", value: attendance === null ? "—" : `${attendance}%`, note: "in the last 25 school days", icon: ClipboardCheck, tone: "green" },
    { label: "Average marks", value: average === null ? "—" : `${average}%`, note: isClassTeacher ? "in all subjects" : "in your subjects", icon: TrendingUp, tone: "blue" },
    { label: "Need attention", value: String(needAttention.length), note: atRisk > 0 ? `${atRisk} at risk` : "Nobody is at risk", icon: TriangleAlert, tone: "red" },
    ...(isClassTeacher ? [{ label: "To review", value: String(classPage.messagesToReview), note: classPage.messagesToReview === 1 ? "message for a parent" : "messages for parents", icon: MessageSquareText, tone: "amber" as const, href: "/teacher/messages" }] : []),
  ];

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] pb-28 pt-6 md:pb-8 lg:px-8 lg:pt-8">
      <div className="mx-auto max-w-[1400px] space-y-4 md:space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageTitle icon={LayoutDashboard} tone="blue">{classPage.className}</PageTitle>
            <p className="mt-1 text-[15px] text-[#586478]">Assalam-o-Alaikum, {name}. {longDate(today, "en")}.</p>
            {!isClassTeacher ? <p className="mt-1 text-sm text-[#586478]">You teach {subjects.join(", ")}. Averages show only your subjects.</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ClassPicker classId={classId} classes={classes} />
            <div className="hidden gap-3 md:flex"><RequestLink />{canScan ? <ScanLink /> : null}</div>
          </div>
        </header>

        {isEmpty ? (
          <section className="rounded-[16px] border border-[#e2e6ee] bg-white px-6 py-12 text-center md:py-16">
            <h2 className="text-xl font-semibold text-[#131f35]">No students in {classPage.className} yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#586478]">The school adds the students after admission. Is a name missing? Send the school a request.</p>
            <div className="mt-6 flex justify-center"><RequestLink /></div>
          </section>
        ) : (
          <>
            {covers.length > 0 ? (
              <section className="rounded-[16px] bg-[#ffeed3] p-5">
                <h2 className="text-[17px] font-semibold text-[#131f35]">You take {covers.length === 1 ? "a lesson" : `${covers.length} lessons`} for somebody today</h2>
                <ul className="mt-1 space-y-1 text-[15px] text-[#131f35]">{covers.map((c) => <li key={c.start}>{showTime(c.start)}: {c.subject} in {c.className}, for {c.absentName}</li>)}</ul>
              </section>
            ) : null}
            <StatTiles stats={stats} />

            <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
              <div className="min-w-0 space-y-4 md:space-y-5">
                <Card title="Attendance" icon={CalendarCheck} tone="green" note="Students present on the last school days">
                  {trend.length < 2 ? <Empty>The line appears after two days of attendance.</Empty> : <><TrendChart data={trend} label="Attendance" height={210} tone="green" /><AsTable data={trend} unit="%" head={["Day", "Present"]} /></>}
                </Card>
                <div className="grid items-start gap-4 md:grid-cols-2 md:gap-5">
                  <div className="space-y-4 md:space-y-5">
                    <Card title="Marks by subject" icon={BookOpen} note="Average of the class">
                      {marks.length === 0 ? <Empty>No marks yet.</Empty> : <BarList data={marks} unit="%" max={100} />}
                    </Card>
                    <Card title="How the class is doing" icon={TrendingUp} tone="green">
                      <StatusBar counts={{ atRisk, needHelp: needAttention.length - atRisk, onTrack: students.length - needAttention.length }} />
                      <p className="mb-2 mt-3 text-[15px] text-[#131f35]">{students.length - needAttention.length} of {students.length} students are on track.</p>
                      <StatusLegend />
                    </Card>
                  </div>
                  <WeakestTopics classPage={classPage} />
                </div>
              </div>
              <aside className="min-w-0 space-y-4 md:space-y-5">
                {isClassTeacher ? <MessagesPanel classPage={classPage} /> : null}
                <Card title="Your lessons today" icon={Clock} tone="navy" action={<Link href="/teacher/timetable" className="shrink-0 text-sm font-medium text-[#1957d2] hover:underline">Timetable</Link>}>
                  {closed ? <Empty>No school today: {closed}.</Empty> : lessons.length === 0 ? <Empty>{hasTimetable ? "No lessons today." : "The school has not put your lessons in a timetable yet."}</Empty> : (
                    <ul className="space-y-2.5 text-[15px]">
                      {lessons.map((l) => <li key={`${l.start}-${l.className}`} className="flex justify-between gap-3"><span className="text-[#131f35]">{l.subject}, {l.className}</span><span className="shrink-0 text-[#586478]">{showTime(l.start)}</span></li>)}
                    </ul>
                  )}
                </Card>
                <ComingUp events={events} today={today} href="/teacher/calendar" count={3} />
              </aside>
            </div>

            <section className="hidden md:block">
              <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Students</h2>
              <StudentTable students={tableStudents} />
              <div className="mt-4 flex items-center justify-between gap-4">
                <AttendanceLegend />
                <Button variant="link" type="button" aria-expanded={showAllStudents} onClick={() => setShowAllStudents((current) => !current)} className="h-auto p-0 text-sm text-[#1957d2]">{showAllLabel}</Button>
              </div>
            </section>

            <section className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:hidden">
              <h2 className="text-[17px] font-semibold text-[#131f35]">{showAllStudents ? "All students" : "Needs attention"}</h2>
              {phoneStudents.length === 0 ? <p className="mt-2 text-sm text-[#586478]">Every student is on track.</p> : null}
              <PhoneStudentList students={phoneStudents} />
              <Button variant="link" type="button" aria-expanded={showAllStudents} onClick={() => setShowAllStudents((current) => !current)} className="mt-2 h-auto p-0 text-sm text-[#1957d2]">{showAllLabel}</Button>
              <RequestLink className="mt-4 w-full" />
            </section>
          </>
        )}
      </div>

      {canScan ? <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden"><ScanLink className="h-[52px] w-full" /></div> : null}
    </main>
  );
}
