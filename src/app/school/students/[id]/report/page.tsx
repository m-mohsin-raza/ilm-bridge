import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { YearReport } from "@/components/year-report";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getReport } from "@/lib/data";
import { BOX, Field } from "../../../form-parts";
import { LoadingCards } from "../../../loading-cards";

type Props = PageProps<"/school/students/[id]/report">;

async function ReportData({ params, searchParams }: Props) {
  const [{ id }, { from, to }] = await Promise.all([params, searchParams]);
  const report = await getReport(id, from, to);
  if (!report) notFound();
  const { school, student } = report;

  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8 print:p-0">
      <div className="print:hidden">
        <Link href={`/school/students/${id}`} className="text-[15px] font-medium text-[#1957d2] hover:underline">Back to {student.name}</Link>
        <h1 className="sr-only">Report card of {student.name}</h1>
        <form className="mt-4 flex flex-wrap items-end gap-4">
          <Field id="from" label="From"><Input id="from" name="from" type="date" defaultValue={report.from} className={BOX} /></Field>
          <Field id="to" label="To"><Input id="to" name="to" type="date" defaultValue={report.to} className={BOX} /></Field>
          <Button type="submit" variant="outline" className="h-[46px] rounded-[10px] px-5">Show these dates</Button>
          <PrintButton />
        </form>
        {school.name ? null : <p className="mt-4 text-sm text-[#8d5406]">Your school&apos;s name is missing at the top. <Link href="/school/details" className="font-medium underline">Add it once here</Link>.</p>}
      </div>

      <YearReport report={report} from={report.from} to={report.to} />
    </main>
  );
}

export default function ReportPage(props: Props) {
  return <Suspense fallback={<LoadingCards />}><ReportData {...props} /></Suspense>;
}
