"use client";

import { CalendarDays, CalendarOff, ClipboardList, Clock, GraduationCap, Handshake, LayoutDashboard, MessageSquareText, NotebookPen, PencilRuler, Plane, ScanLine, Share2, UserPlus } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";
import type { Teacher } from "@/lib/auth";
import type { Lang } from "@/lib/types";
import { ClassMenu } from "./class-menu";

const messages: NavItem = { label: "Messages", href: "/teacher/messages", icon: MessageSquareText, tone: "amber" }; // only for the class teacher
const quizzes: NavItem = { label: "My quizzes", href: "/teacher/quizzes", icon: ClipboardList, tone: "blue" }; // only for who enters marks
const leave: NavItem = { label: "Leave requests", href: "/teacher/leave", icon: CalendarOff, tone: "green" }; // only for the class teacher
const meetings: NavItem = { label: "Parent meetings", href: "/teacher/meetings", icon: Handshake, tone: "green" }; // only for the class teacher
const practice: NavItem = { label: "Practice questions", href: "/teacher/practice", icon: PencilRuler, tone: "blue" }; // only for who enters marks
const items: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard, tone: "blue" },
  { label: "Scan register", href: "/teacher/scan", icon: ScanLine, tone: "green" },
  quizzes,
  { label: "Homework", href: "/teacher/homework", icon: NotebookPen, tone: "blue" },
  { label: "Exams", href: "/teacher/exams", icon: GraduationCap, tone: "blue" },
  practice,
  messages,
  leave,
  meetings,
  { label: "Notices and notes", href: "/teacher/share", icon: Share2, tone: "red" },
  { label: "Timetable", href: "/teacher/timetable", icon: Clock, tone: "navy" },
  { label: "Academic calendar", href: "/teacher/calendar", icon: CalendarDays, tone: "green" },
  { label: "My leave", href: "/teacher/my-leave", icon: Plane, tone: "amber" },
  { label: "Student requests", href: "/teacher/requests", icon: UserPlus, tone: "amber" },
];

export function TeacherNav({ teacher, language }: { teacher: Pick<Teacher, "classId" | "classes" | "isClassTeacher" | "subjects"> | null; language: Lang }) {
  return (
    <SideNav label="Teacher menu" language={language} items={items.filter((i) => (![messages, leave, meetings].includes(i) || teacher?.isClassTeacher) && ((i !== quizzes && i !== practice) || (teacher?.subjects.length ?? 0) > 0))}>
      {teacher ? <ClassMenu classId={teacher.classId} classes={teacher.classes} language={language} /> : null}
    </SideNav>
  );
}
