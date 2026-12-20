"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ErrorTestSwitch } from "@/components/error-card";
import { logout } from "@/lib/auth-actions";

const tabs = [
  { label: "Class", href: "/teacher" },
  { label: "Scan register", href: "/teacher/scan" },
  { label: "Messages", href: "/teacher/messages" },
];

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return (
    <div className="min-h-svh bg-white">
      <Suspense fallback={null}><TeacherHeader /></Suspense>
      <ErrorTestSwitch>{children}</ErrorTestSwitch>
    </div>
  );
}

function TeacherHeader() {
  const pathname = usePathname();

  return (
      <header className="hidden border-b border-[#e2e6ee] bg-white md:block">
        <div className="mx-auto flex min-h-[68px] max-w-[1280px] items-center justify-between gap-5 px-[22px]">
          <div className="flex min-w-0 items-center gap-8">
            <Link href="/teacher" className="flex shrink-0 items-center gap-2.5 font-bold text-[#131f35]">
              <span aria-hidden="true" className="size-8 rounded-[9px] bg-[#1957d2]" />
              <span>ilm-Bridge</span>
            </Link>
            <nav aria-label="Teacher menu" className="flex h-[68px] items-stretch gap-1">
              {tabs.map((tab) => {
                const active = pathname === tab.href || (tab.href !== "/teacher" && pathname.startsWith(`${tab.href}/`));
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center px-3 text-sm font-medium ${active ? "text-[#1957d2]" : "text-[#586478] hover:text-[#131f35]"}`}
                  >
                    {tab.label}
                    {active ? <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-[2px] bg-[#1957d2]" /> : null}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-sm">
            <span className="hidden text-[#586478] sm:inline">Miss Ayesha</span>
            <form action={logout}>
              <button type="submit" className="font-medium text-[#1957d2] hover:underline">Log out</button>
            </form>
          </div>
        </div>
      </header>
  );
}
