import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Avatar } from "./avatar";
import { menuText } from "@/lib/menu-language";
import { menuLanguage } from "@/lib/menu-language-data";
import type { Lang } from "@/lib/types";
import { Brand } from "./brand";
import { InstallInMenu } from "./install-app";
import { MenuLanguageSwitch } from "./menu-language-switch";
import { PhoneMenu } from "./phone-menu";

type Props = {
  home: string;
  nav: ReactNode;      // the links
  person: ReactNode;   // name and position
  guide: ReactNode;    // opens by itself on the first login
  logout: () => Promise<void>;
  children: ReactNode;
};

/** Below the name: the guide, the language, the home screen and the way out. */
async function MenuFoot({ guide, logout }: Pick<Props, "guide" | "logout">) {
  const language = await menuLanguage();
  return (
    <div dir={language === "ur" ? "rtl" : "ltr"} className={`mt-2 ${language === "ur" ? "font-urdu" : ""}`}>
      <Suspense>{guide}</Suspense>
      <MenuLanguageSwitch language={language} />
      <InstallInMenu language={language} />
      <form action={logout}>
        <button type="submit" className="flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#dbe6fb] hover:bg-white/10"><LogOut aria-hidden="true" className="size-[18px] shrink-0" />{menuText("Log out", language)}</button>
      </form>
    </div>
  );
}

/** The school and teacher portals: a menu on the left, or behind a button on phones and small tablets. */
export function SideShell({ home, nav, person, guide, logout, children }: Props) {
  const menu = (
    <>
      <Suspense fallback={<div className="flex-1" />}>{nav}</Suspense>
      <div className="border-t border-white/15 p-4">
        <Suspense fallback={<div className="h-10" />}>{person}</Suspense>
        <Suspense fallback={<div className="mt-2 h-[120px]" />}><MenuFoot guide={guide} logout={logout} /></Suspense>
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

/** The name opens their own profile. */
export function Person({ name, photo, href, language }: { name: string; photo: string | null; href: string; language: Lang }) {
  return (
    <Link href={href} dir={language === "ur" ? "rtl" : "ltr"} className="flex items-center gap-3 rounded-[10px] px-1 py-1 hover:bg-white/10">
      <Avatar name={name} photo={photo} className="size-10 bg-white/15 text-sm text-white" />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium text-white">{name}</span>
        <span lang={language} className={`block truncate text-[13px] text-[#c4d3f0] ${language === "ur" ? "font-urdu leading-[2.2]" : ""}`}>{menuText("See my profile", language)}</span>
      </span>
    </Link>
  );
}
