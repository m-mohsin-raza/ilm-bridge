import { Suspense } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Brand } from "@/components/brand";
import { requireAdmin } from "@/lib/auth";
import { logoutSchool } from "@/lib/auth-actions";
import { SchoolNav, SchoolTabs } from "./school-nav";

async function SchoolName() {
  try {
    return (await requireAdmin()).name;
  } catch (error) {
    unstable_rethrow(error); // the redirect to another page
    return null; // the page below shows the error
  }
}

export default function SchoolLayout({ children }: LayoutProps<"/school">) {
  return (
    <div className="min-h-svh bg-white">
      <header className="print:hidden border-b border-[#e2e6ee] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-8 px-[22px] md:min-h-[68px]">
          <Link href="/school" className="py-4 md:py-0"><Brand /></Link>
          <div className="order-last w-full md:order-none md:w-auto md:flex-1">
            <Suspense fallback={<SchoolTabs pathname="" />}><SchoolNav /></Suspense>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-[15px]">
            <Link href="/school/details" title="School details" className="text-[#586478] hover:underline"><Suspense><SchoolName /></Suspense></Link>
            <form action={logoutSchool}>
              <button type="submit" className="font-medium text-[#1957d2] hover:underline">Log out</button>
            </form>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
