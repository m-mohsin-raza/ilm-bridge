import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Avatar } from "./avatar";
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

/** href: their own profile. */
export function Person({ name, title, photo, href }: { name: string; title: string; photo: string | null; href?: string }) {
  const inside = (
    <>
      <Avatar name={name} photo={photo} className="size-10 bg-white/15 text-sm text-white" />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium text-white">{name}</span>
        <span className="block truncate text-[13px] text-[#c4d3f0]">{href ? "See my profile" : title}</span>
      </span>
    </>
  );
  const box = "flex items-center gap-3 rounded-[10px] px-1 py-1";
  return href ? <Link href={href} className={`${box} hover:bg-white/10`}>{inside}</Link> : <div className={box}>{inside}</div>;
}
