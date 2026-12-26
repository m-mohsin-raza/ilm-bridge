"use client";

import { usePathname } from "next/navigation";
import { NavTabs } from "@/components/nav-tabs";

const tabs = [
  { label: "Class", href: "/teacher" },
  { label: "Scan register", href: "/teacher/scan" },
  { label: "Timetable", href: "/teacher/timetable" },
  { label: "Share", href: "/teacher/share" },
];
const messages = { label: "Messages", href: "/teacher/messages" }; // only for the class teacher

export function TeacherTabs({ pathname, withMessages = false }: { pathname: string; withMessages?: boolean }) {
  return <NavTabs label="Teacher menu" tabs={withMessages ? [...tabs, messages] : tabs} pathname={pathname} />;
}

export function TeacherNav({ withMessages }: { withMessages: boolean }) {
  return <TeacherTabs pathname={usePathname()} withMessages={withMessages} />;
}
