"use client";

import { usePathname } from "next/navigation";
import { NavTabs } from "@/components/nav-tabs";

const tabs = [
  { label: "Overview", href: "/school/overview" },
  { label: "Classes", href: "/school" },
  { label: "Students", href: "/school/students" },
  { label: "Teachers", href: "/school/teachers" },
  { label: "Notices", href: "/school/notices" },
  { label: "Fees", href: "/school/fees" },
];

export function SchoolTabs({ pathname }: { pathname: string }) {
  return <NavTabs label="School menu" tabs={tabs} pathname={pathname} />;
}

export function SchoolNav() {
  const pathname = usePathname();
  // One class belongs to Classes, one student to Students.
  const tab = tabs.filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return <SchoolTabs pathname={tab?.href ?? ""} />;
}
