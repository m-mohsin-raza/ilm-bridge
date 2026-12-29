import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Brand } from "./brand";
import { PhoneMenu } from "./phone-menu";

type Props = {
  home: string;
  nav: ReactNode;      // the links
  person: ReactNode;   // name and position
  logout: () => Promise<void>;
  children: ReactNode;
};

/** The school and teacher portals: a menu on the left, or behind a button on phones and small tablets. */
export function SideShell({ home, nav, person, logout, children }: Props) {
  const menu = (
    <>
      <Suspense fallback={<div className="flex-1" />}>{nav}</Suspense>
      <div className="border-t border-white/15 p-4">
        <Suspense fallback={<div className="h-10" />}>{person}</Suspense>
        <form action={logout} className="mt-3">
          <button type="submit" className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#dbe6fb] hover:bg-white/10"><LogOut aria-hidden="true" className="size-[18px]" />Log out</button>
        </form>
      </div>
    </>
  );
  return (
    <div className="min-h-svh bg-white lg:pl-[248px] print:pl-0">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-[#0c2d6f] lg:flex print:hidden">
        <Link href={home} className="px-6 py-5"><Brand light /></Link>
        {menu}
      </aside>
      <header className="flex h-[60px] items-center justify-between border-b border-[#e2e6ee] bg-white px-[22px] lg:hidden print:hidden">
        <Link href={home}><Brand /></Link>
        <PhoneMenu>{menu}</PhoneMenu>
      </header>
      {children}
    </div>
  );
}

export function Person({ name, title }: { name: string; title: string }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white">{initials(name)}</span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium text-white">{name}</span>
        <span className="block truncate text-[13px] text-[#c4d3f0]">{title}</span>
      </span>
    </div>
  );
}

/** "Miss Ayesha Khan" as "AK". */
export function initials(name: string): string {
  const words = name.replace(/^(mr|mrs|ms|miss|sir|madam|dr)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => w?.[0]?.toUpperCase() ?? "").join("");
}
