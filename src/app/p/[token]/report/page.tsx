import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { ExamCardSheet } from "@/components/report-card";
import { YearReport } from "@/components/year-report";
import { getParentReport } from "@/lib/data";
import { parentAccess } from "@/lib/parent-access";

type Props = PageProps<"/p/[token]/report">;

/** The report card of the year, or with ?exam= the result card of one exam, to print or save. */
async function ReportData({ params, searchParams }: Props) {
  const [{ token }, { exam }] = await Promise.all([params, searchParams]);
  await connection();
  const access = await parentAccess(token);
  const data = access === "open" || access === "preview" ? await getParentReport(token, exam) : null;
  if (!data) redirect(`/p/${token}`); // asks for the digits there
  const isUrdu = data.language === "ur";
  return (
    <main className="mx-auto max-w-[860px] px-4 py-5 md:px-[22px] md:py-8 print:max-w-none print:p-0">
      <div dir={isUrdu ? "rtl" : "ltr"} lang={data.language} className={`flex flex-wrap items-center justify-between gap-3 print:hidden ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
        <Link href={`/p/${token}`} className="text-[16px] font-medium text-[#1957d2] hover:underline">{isUrdu ? "واپس جائیں" : "Back"}</Link>
        <PrintButton label={isUrdu ? "پرنٹ کریں یا PDF محفوظ کریں" : "Print or save as PDF"} />
      </div>
      {data.exam ? <ExamCardSheet data={data.exam} card={data.exam.cards[0]} /> : <YearReport report={data.report} from={data.from} to={data.to} />}
    </main>
  );
}

export default function ParentReportPage(props: Props) {
  return <Suspense fallback={<div aria-hidden="true" className="min-h-screen bg-white" />}><ReportData {...props} /></Suspense>;
}
