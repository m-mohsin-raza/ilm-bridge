"use client";

import { usePathname } from "next/navigation";
import { NavTabs } from "@/components/nav-tabs";

const tabs = [
  { label: "Classes", href: "/school" },
  { label: "Teachers", href: "/school/teachers" },
];

export function SchoolTabs({ pathname }: { pathname: string }) {
  return <NavTabs label="School menu" tabs={tabs} pathname={pathname} />;
}

export function SchoolNav() {
  return <SchoolTabs pathname={usePathname()} />;
}
