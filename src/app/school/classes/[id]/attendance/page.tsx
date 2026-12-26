import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMonth } from "@/lib/data";
import { BOX, Field } from "../../../form-parts";
import { LoadingCards } from "../../../loading-cards";
import { DownloadMonth } from "./download-month";

type Props = PageProps<"/school/classes/[id]/attendance">;
const LETTER = { present: "P", absent: "A", leave: "L" } as const;
const COLOR = { present: "", absent: "bg-[#feebe9] font-semibold text-[#b02a2d]", leave: "bg-[#ffeed3] text-[#8d5406]" } as const;

async function MonthData({ params, searchParams }: Props) {
  const [{ id }, { month }] = await Promise.all([params, searchParams]);
  const page = await getMonth(id, month);
  if (!page) notFound();
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${page.month}-01T00:00:00Z`));

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8 print:p-0">
      <Link href={`/school/classes/${id}`} className="text-[15px] font-medium text-[#1957d2] hover:underline print:hidden">Back to {page.className}</Link>
      <h1 className="mt-2 text-[28px] font-bold leading-tight text-[#0c2d6f]">Attendance of {page.className}, {title}</h1>
      <form className="mt-5 flex flex-wrap items-end gap-4 print:hidden">
        <Field id="month" label="Month"><Input id="month" name="month" type="month" defaultValue={page.month} placeholder="2026-12" className={BOX} /></Field>
        <Button type="submit" variant="outline" className="h-[46px] rounded-[10px] px-5">Show</Button>
        {page.dates.length > 0 ? <><PrintButton /><DownloadMonth page={page} /></> : null}
      </form>
      {page.dates.length === 0 ? <p className="mt-6 rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">No attendance was saved in {title}.</p> : (
        <>
          <p className="mt-6 text-sm text-[#586478]">P is present, A is absent, L is on leave. Only days with saved attendance are shown.</p>
          <div className="mt-3 overflow-x-auto print:overflow-visible">
            <table className="border-collapse text-center text-sm text-[#131f35] print:text-[9px]">
              <thead>
                <tr className="text-[#586478]">
                  <th scope="col" className="border border-[#e2e6ee] px-3 py-2 text-left font-medium">Student</th>
                  {page.dates.map((date) => <th key={date} scope="col" className="border border-[#e2e6ee] px-2 py-2 font-medium">{Number(date.slice(8))}</th>)}
                  {["P", "A", "L", "%"].map((h) => <th key={h} scope="col" className="border border-[#e2e6ee] bg-[#f7f9fd] px-2 py-2 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {page.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="whitespace-nowrap border border-[#e2e6ee] px-3 py-1.5 text-left font-medium">{row.rollNo}. {row.name}</th>
                    {row.cells.map((status, i) => <td key={page.dates[i]} className={`border border-[#e2e6ee] px-2 ${status ? COLOR[status] : ""}`}>{status ? LETTER[status] : ""}</td>)}
                    {[row.count.present, row.count.absent, row.count.leave, row.count.percent === null ? "—" : `${row.count.percent}%`].map((n, i) => <td key={i} className="border border-[#e2e6ee] bg-[#f7f9fd] px-2 font-medium">{n}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

export default function MonthlyAttendancePage(props: Props) {
  return <Suspense fallback={<LoadingCards />}><MonthData {...props} /></Suspense>;
}
