import { unstable_rethrow } from "next/navigation";
import { PortalGuide } from "@/components/portal-guide";
import { Person, SideShell } from "@/components/side-shell";
import { requireTeacher, type Teacher } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { menuLanguage } from "@/lib/menu-language-data";
import { TeacherNav } from "./teacher-nav";

async function me(): Promise<Teacher | null> {
  try {
    return await requireTeacher();
  } catch (error) {
    unstable_rethrow(error); // the redirect to the login
    return null; // the page shows the error
  }
}

async function Nav() {
  return <TeacherNav teacher={await me()} language={await menuLanguage()} />;
}

async function Me() {
  const teacher = await me();
  return teacher ? <Person name={teacher.name} photo={teacher.photo} href="/teacher/profile" language={await menuLanguage()} /> : null;
}

async function Guide() {
  const teacher = await me();
  return teacher ? <PortalGuide person={teacher.id} kind={teacher.isClassTeacher ? "class-teacher" : "subject-teacher"} language={await menuLanguage()} /> : null;
}

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return <SideShell home="/teacher" nav={<Nav />} person={<Me />} guide={<Guide />} logout={logout}>{children}</SideShell>;
}
