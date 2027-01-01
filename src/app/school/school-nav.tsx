"use client";

import { CalendarDays, ClipboardList, ClipboardPen, GraduationCap, History, IdCard, LayoutDashboard, Megaphone, School, Settings, UserCheck, UserPlus, Wallet } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";
import type { Waiting } from "@/lib/data";
import type { Lang } from "@/lib/types";

const items = ({ requests, staffLeave, admissions }: Waiting): NavItem[] => [
  { label: "Dashboard", href: "/school/overview", icon: LayoutDashboard, tone: "blue" },
  { label: "Classes", href: "/school", icon: School, tone: "green" },
  { label: "Students", href: "/school/students", icon: GraduationCap, tone: "navy" },
  { label: "Admission forms", href: "/school/admissions", icon: ClipboardPen, tone: "navy", count: admissions },
  { label: "Teacher requests", href: "/school/requests", icon: UserPlus, tone: "red", count: requests },
  { label: "Staff", href: "/school/teachers", icon: IdCard, tone: "amber" },
  { label: "Staff attendance", href: "/school/staff-day", icon: UserCheck, tone: "green", count: staffLeave },
  { label: "Exams", href: "/school/exams", icon: ClipboardList, tone: "blue" },
  { label: "Notices", href: "/school/notices", icon: Megaphone, tone: "red" },
  { label: "Academic calendar", href: "/school/calendar", icon: CalendarDays, tone: "green" },
  { label: "Fees", href: "/school/fees", icon: Wallet, tone: "amber" },
  { label: "Activity record", href: "/school/activity", icon: History, tone: "navy" },
  { label: "School profile", href: "/school/details", icon: Settings, tone: "blue" },
];

export function SchoolNav({ waiting, language }: { waiting: Waiting; language: Lang }) {
  return <SideNav label="School menu" items={items(waiting)} language={language} />;
}
