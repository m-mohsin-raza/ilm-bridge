"use client";

import { CalendarOff, GraduationCap, IdCard, LayoutDashboard, School, Settings, Wallet } from "lucide-react";
import { SideNav, type NavItem } from "@/components/side-nav";

const items: NavItem[] = [
  { label: "Dashboard", href: "/school/overview", icon: LayoutDashboard },
  { label: "Classes", href: "/school", icon: School },
  { label: "Students", href: "/school/students", icon: GraduationCap },
  { label: "Staff", href: "/school/teachers", icon: IdCard },
  { label: "Notices and holidays", href: "/school/notices", icon: CalendarOff },
  { label: "Fees", href: "/school/fees", icon: Wallet },
  { label: "School details", href: "/school/details", icon: Settings },
];

export function SchoolNav() {
  return <SideNav label="School menu" items={items} />;
}
