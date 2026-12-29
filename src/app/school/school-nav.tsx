"use client";

import { CalendarDays, GraduationCap, History, IdCard, LayoutDashboard, Megaphone, School, Settings, UserPlus, Wallet } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";

const items = (requests: number): NavItem[] => [
  { label: "Dashboard", href: "/school/overview", icon: LayoutDashboard, tone: "blue" },
  { label: "Classes", href: "/school", icon: School, tone: "green" },
  { label: "Students", href: "/school/students", icon: GraduationCap, tone: "navy" },
  { label: "Teacher requests", href: "/school/requests", icon: UserPlus, tone: "red", count: requests },
  { label: "Staff", href: "/school/teachers", icon: IdCard, tone: "amber" },
  { label: "Notices", href: "/school/notices", icon: Megaphone, tone: "red" },
  { label: "Academic calendar", href: "/school/calendar", icon: CalendarDays, tone: "green" },
  { label: "Fees", href: "/school/fees", icon: Wallet, tone: "amber" },
  { label: "Activity record", href: "/school/activity", icon: History, tone: "navy" },
  { label: "School profile", href: "/school/details", icon: Settings, tone: "blue" },
];

export function SchoolNav({ requests }: { requests: number }) {
  return <SideNav label="School menu" items={items(requests)} />;
}
