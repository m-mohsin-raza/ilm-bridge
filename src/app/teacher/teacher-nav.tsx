"use client";

import { CalendarDays, LayoutDashboard, MessageSquareText, ScanLine, Share2 } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";

const messages: NavItem = { label: "Messages", href: "/teacher/messages", icon: MessageSquareText }; // only for the class teacher
const items: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
  { label: "Scan register", href: "/teacher/scan", icon: ScanLine },
  messages,
  { label: "Notices and notes", href: "/teacher/share", icon: Share2 },
  { label: "Timetable", href: "/teacher/timetable", icon: CalendarDays },
];

export function TeacherNav({ withMessages }: { withMessages: boolean }) {
  return <SideNav label="Teacher menu" items={withMessages ? items : items.filter((i) => i !== messages)} />;
}
