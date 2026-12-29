"use client";

import { CalendarDays, Clock, LayoutDashboard, MessageSquareText, ScanLine, Share2, UserPlus } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";
import type { Teacher } from "@/lib/auth";
import { ClassMenu } from "./class-menu";

const messages: NavItem = { label: "Messages", href: "/teacher/messages", icon: MessageSquareText, tone: "amber" }; // only for the class teacher
const items: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard, tone: "blue" },
  { label: "Scan register", href: "/teacher/scan", icon: ScanLine, tone: "green" },
  messages,
  { label: "Notices and notes", href: "/teacher/share", icon: Share2, tone: "red" },
  { label: "Timetable", href: "/teacher/timetable", icon: Clock, tone: "navy" },
  { label: "Academic calendar", href: "/teacher/calendar", icon: CalendarDays, tone: "green" },
  { label: "Student requests", href: "/teacher/requests", icon: UserPlus, tone: "amber" },
];

export function TeacherNav({ teacher }: { teacher: Pick<Teacher, "classId" | "classes" | "isClassTeacher"> | null }) {
  return (
    <SideNav label="Teacher menu" items={teacher?.isClassTeacher ? items : items.filter((i) => i !== messages)}>
      {teacher ? <ClassMenu classId={teacher.classId} classes={teacher.classes} /> : null}
    </SideNav>
  );
}
