import { unstable_rethrow } from "next/navigation";
import { Person, SideShell } from "@/components/side-shell";
import { requireTeacher, type Teacher } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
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
  return <TeacherNav teacher={await me()} />;
}

async function Me() {
  const teacher = await me();
  return teacher ? <Person name={teacher.name} title={teacher.title} photo={teacher.photo} href="/teacher/profile" /> : null;
}

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return <SideShell home="/teacher" nav={<Nav />} person={<Me />} logout={logout}>{children}</SideShell>;
}
