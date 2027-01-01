import { unstable_rethrow } from "next/navigation";
import { PortalGuide } from "@/components/portal-guide";
import { Person, SideShell } from "@/components/side-shell";
import { requireAdmin, type Staff } from "@/lib/auth";
import { getWaiting } from "@/lib/data";
import { logoutSchool } from "@/lib/auth-actions";
import { menuLanguage } from "@/lib/menu-language-data";
import { SchoolNav } from "./school-nav";

async function me(): Promise<Staff | null> {
  try {
    return await requireAdmin();
  } catch (error) {
    unstable_rethrow(error); // the redirect to another page
    return null; // the page shows the error
  }
}

async function Nav() {
  const nothing = { requests: 0, staffLeave: 0, admissions: 0 };
  const language = await menuLanguage();
  if (!(await me())) return <SchoolNav waiting={nothing} language={language} />;
  // The menu must also work if the number cannot be read.
  return <SchoolNav waiting={await getWaiting().catch(() => nothing)} language={language} />;
}

async function Me() {
  const person = await me();
  return person ? <Person name={person.name} photo={person.photo} href="/school/account" language={await menuLanguage()} /> : null;
}

async function Guide() {
  const person = await me();
  return person ? <PortalGuide person={person.id} kind="school" language={await menuLanguage()} /> : null;
}

export default function SchoolLayout({ children }: LayoutProps<"/school">) {
  return <SideShell home="/school/overview" nav={<Nav />} person={<Me />} guide={<Guide />} logout={logoutSchool}>{children}</SideShell>;
}
