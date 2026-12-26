import { Suspense } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Brand } from "@/components/brand";
import { requireTeacher } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { TeacherNav, TeacherTabs } from "./teacher-nav";

async function TeacherName() {
  try {
    return (await requireTeacher()).name;
  } catch (error) {
    unstable_rethrow(error); // the redirect to /login
    return null; // the page below shows the error
  }
}

async function Nav() {
  let withMessages = false;
  try {
    withMessages = (await requireTeacher()).isClassTeacher;
  } catch (error) {
    unstable_rethrow(error);
  }
  return <TeacherNav withMessages={withMessages} />;
}

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return (
    <div className="min-h-svh bg-white">
      <header className="hidden border-b border-[#e2e6ee] bg-white md:block">
        <div className="mx-auto flex min-h-[68px] max-w-[1280px] items-center justify-between gap-5 px-[22px]">
          <div className="flex min-w-0 items-center gap-8">
            <Link href="/teacher"><Brand /></Link>
            <Suspense fallback={<TeacherTabs pathname="" />}><Nav /></Suspense>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-[15px]">
            <span className="text-[#586478]"><Suspense><TeacherName /></Suspense></span>
            <form action={logout}>
              <button type="submit" className="font-medium text-[#1957d2] hover:underline">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="border-b border-[#e2e6ee] px-[14px] md:hidden"><Suspense fallback={<TeacherTabs pathname="" />}><Nav /></Suspense></div>
      {children}
    </div>
  );
}
