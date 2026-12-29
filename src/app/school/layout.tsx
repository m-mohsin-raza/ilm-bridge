import { unstable_rethrow } from "next/navigation";
import { Person, SideShell } from "@/components/side-shell";
import { requireAdmin, type Staff } from "@/lib/auth";
import { getRequestCount } from "@/lib/data";
import { logoutSchool } from "@/lib/auth-actions";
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
  if (!(await me())) return <SchoolNav requests={0} />;
  // The menu must also work if the number cannot be read.
  return <SchoolNav requests={await getRequestCount().catch(() => 0)} />;
}

async function Me() {
  const person = await me();
  return person ? <Person name={person.name} title={person.title === person.name ? "School portal" : person.title} photo={person.photo} href="/school/account" /> : null;
}

export default function SchoolLayout({ children }: LayoutProps<"/school">) {
  return <SideShell home="/school/overview" nav={<Nav />} person={<Me />} logout={logoutSchool}>{children}</SideShell>;
}
