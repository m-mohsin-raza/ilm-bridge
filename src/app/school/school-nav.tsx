"use client";

import { usePathname } from "next/navigation";
import { NavTabs } from "@/components/nav-tabs";

const tabs = [
  { label: "Classes", href: "/school" },
  { label: "Students", href: "/school/students" },
  { label: "Teachers", href: "/school/teachers" },
];

export function SchoolTabs({ pathname }: { pathname: string }) {
  return <NavTabs label="School menu" tabs={tabs} pathname={pathname} />;
}

export function SchoolNav() {
  const pathname = usePathname();
  // One class belongs to Classes, one student to Students.
  const tab = tabs.findLast(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
  return <SchoolTabs pathname={tab?.href ?? ""} />;
}
