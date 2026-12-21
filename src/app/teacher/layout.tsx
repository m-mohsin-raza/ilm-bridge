import { Suspense } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Brand } from "@/components/brand";
import { ErrorTestSwitch } from "@/components/error-card";
import { requireTeacher } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { TeacherNav, TeacherTabs } from "./teacher-nav";

async function TeacherName() {
  try {
    return (await requireTeacher()).name;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return (
    <div className="min-h-svh bg-white">
      <header className="hidden border-b border-[#e2e6ee] bg-white md:block">
        <div className="mx-auto flex min-h-[68px] max-w-[1280px] items-center justify-between gap-5 px-[22px]">
          <div className="flex min-w-0 items-center gap-8">
            <Link href="/teacher"><Brand /></Link>
            <Suspense fallback={<TeacherTabs pathname="" />}><TeacherNav /></Suspense>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-sm">
            <span className="hidden text-[#586478] sm:inline"><Suspense><TeacherName /></Suspense></span>
            <form action={logout}>
              <button type="submit" className="font-medium text-[#1957d2] hover:underline">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <ErrorTestSwitch>{children}</ErrorTestSwitch>
    </div>
  );
}
