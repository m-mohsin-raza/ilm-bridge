import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPublicSchool } from "@/lib/data";
import { AdmissionFormView } from "./admission-form";

export const metadata: Metadata = { title: "Admission form" };

async function AdmissionData() {
  const page = await getPublicSchool();
  if (!page) redirect("/login");
  if (!page.details.admissionsOpen) redirect("/about");
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-8">
      <div className="mx-auto max-w-[760px]">
        <Link href="/about" dir="auto" className="text-[15px] font-medium text-[#1957d2] hover:underline">{page.details.name}</Link>
        <h1 className="mt-2 text-[28px] font-bold text-[#0c2d6f]">Admission form</h1>
        <p className="mt-1 text-[15px] text-[#586478]">This is only a request. The school reads it and calls you. Nothing is paid here.</p>
        <AdmissionFormView phone={page.details.phone} />
      </div>
    </main>
  );
}

export default function AdmissionPage() {
  return <Suspense fallback={<div aria-hidden="true" className="min-h-svh bg-[#f7f9fd]" />}><AdmissionData /></Suspense>;
}
