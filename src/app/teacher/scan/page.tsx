import { Suspense } from "react";
import { connection } from "next/server";
import { getScanForm } from "@/lib/data";
import { ScanView } from "@/app/teacher/scan/scan-view";

async function ScanFormData() {
  await connection();
  const scanForm = await getScanForm();
  return <ScanView scanForm={scanForm} />;
}

function ScanPageLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1280px] space-y-6 px-[22px] py-8">
      <div className="h-9 w-56 animate-pulse rounded bg-[#f7f9fd]" />
      <div className="grid gap-8 md:grid-cols-2">
        <div className="h-[420px] animate-pulse rounded-[14px] bg-[#f7f9fd]" />
        <div className="h-[420px] animate-pulse rounded-[14px] bg-[#e6efff]" />
      </div>
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense fallback={<ScanPageLoading />}>
      <ScanFormData />
    </Suspense>
  );
}
