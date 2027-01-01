"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { menuText } from "@/lib/menu-language";
import type { Lang } from "@/lib/types";
import { TONES, type Tone } from "./tones";

/** count: how many things wait there. */
export type NavItem = { label: string; href: string; icon: LucideIcon; tone: Tone; count?: number };

const OWN_PAGES = ["/teacher/profile", "/school/account"]; // opened from the name, not from the menu

/** The links of the side menu. A page inside a part, such as one student, keeps that part marked. */
export function SideNav({ label, items, language, children }: { label: string; items: NavItem[]; language: Lang; children?: ReactNode }) {
  const pathname = usePathname();
  const active = items.filter(({ href }) => pathname === href || (pathname.startsWith(`${href}/`) && !OWN_PAGES.includes(pathname))).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label={label} dir={language === "ur" ? "rtl" : "ltr"} className="flex-1 space-y-1 overflow-y-auto px-4 py-2">
      {items.map(({ label: name, href, icon: Icon, tone, count = 0 }) => {
        const isActive = active?.href === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium ${isActive ? "bg-white text-[#0c2d6f]" : "text-[#dbe6fb] hover:bg-white/10"}`}
          >
            <Icon aria-hidden="true" className={`size-[18px] shrink-0 ${isActive ? TONES[tone].text : TONES[tone].menu}`} />
            <span lang={language} className={`min-w-0 flex-1 truncate ${language === "ur" ? "font-urdu leading-[2.6]" : ""}`}>{menuText(name, language)}</span>
            {count > 0 ? <span className="rounded-full bg-[#e9b45c] px-2 text-xs font-semibold leading-5 text-[#131f35]">{count}<span className="sr-only"> waiting</span></span> : null}
          </Link>
        );
      })}
      {children}
    </nav>
  );
}
