"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon };

/** The links of the side menu. A page inside a part, such as one student, keeps that part marked. */
export function SideNav({ label, items }: { label: string; items: NavItem[] }) {
  const pathname = usePathname();
  const active = items.filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label={label} className="flex-1 space-y-1 overflow-y-auto px-4 py-2">
      {items.map(({ label: name, href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active?.href === href ? "page" : undefined}
          className={`flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium ${active?.href === href ? "bg-white text-[#0c2d6f]" : "text-[#dbe6fb] hover:bg-white/10"}`}
        >
          <Icon aria-hidden="true" className="size-[18px] shrink-0" />
          {name}
        </Link>
      ))}
    </nav>
  );
}
