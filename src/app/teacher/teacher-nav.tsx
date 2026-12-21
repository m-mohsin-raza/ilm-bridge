"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { label: "Class", href: "/teacher" },
  { label: "Scan register", href: "/teacher/scan" },
  { label: "Messages", href: "/teacher/messages" },
];

export function TeacherTabs({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Teacher menu" className="flex h-[68px] items-stretch gap-1">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex items-center px-3 text-[15px] font-medium ${active ? "text-[#1957d2]" : "text-[#586478] hover:text-[#131f35]"}`}
          >
            {tab.label}
            {active ? <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-[2px] bg-[#1957d2]" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function TeacherNav() {
  return <TeacherTabs pathname={usePathname()} />;
}
