import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { getReceipt } from "@/lib/data";
import { METHOD_LABEL, rupees } from "@/lib/fees";
import { fullDate } from "@/lib/messages";
import { LoadingCards } from "../../../loading-cards";

async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const receipt = await getReceipt((await params).id);
  if (!receipt) notFound();
  const { school, payment: p } = receipt;
  const rows = [
    ["Student", `${p.studentName}, ${p.className}, roll ${p.rollNo}`],
    ["Fee", p.title],
    ["Full amount", `Rs ${rupees(p.fee)}`],
    ...(p.discount > 0 ? [["Discount", `Rs ${rupees(p.discount)}${p.discountNote ? ` (${p.discountNote})` : ""}`]] : []),
    ["Paid with this receipt", `Rs ${rupees(p.amount)}, ${METHOD_LABEL[p.method].toLowerCase()}`],
    ["Still to pay today", p.left === 0 ? "Nothing" : `Rs ${rupees(p.left)}`],
    ["Received by", p.receivedBy],
  ];
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 print:bg-white print:p-0 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[640px]">
        <div className="mb-5 flex items-center justify-between gap-4 print:hidden">
          <Link href="/school/fees" className="text-[15px] font-medium text-[#1957d2] hover:underline">Fees</Link>
          <PrintButton />
        </div>
        <article className="relative rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[#131f35] md:p-8">
          <header className="border-b border-[#e2e6ee] pb-4">
            <p className="text-[20px] font-bold text-[#0c2d6f]">{school.name || "School"}</p>
            {school.address || school.phone ? <p className="text-sm text-[#586478]">{[school.address, school.phone].filter(Boolean).join(", ")}</p> : null}
          </header>
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="text-[24px] font-bold">Fee receipt</h1>
            <p className="text-sm">No. <span className="font-semibold">{p.receiptNo}</span>, {fullDate(p.paidOn)}</p>
          </div>
          {p.cancelled ? <p className="mt-3 rounded-[10px] bg-[#feebe9] p-3 font-semibold text-[#b02a2d]">Cancelled. This receipt is not valid.</p> : null}
          <dl className="mt-4 divide-y divide-[#e2e6ee]">
            {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-6 py-2.5 text-[15px]"><dt className="text-[#586478]">{label}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{value}</dd></div>)}
          </dl>
          <p className="mt-10 border-t border-[#8e9ab0] pt-2 text-sm text-[#586478] sm:ml-auto sm:w-[220px]">Signature and stamp</p>
        </article>
      </div>
    </main>
  );
}

export default function ReceiptPage({ params }: PageProps<"/school/fees/receipt/[id]">) {
  return <Suspense fallback={<LoadingCards />}><Receipt params={params} /></Suspense>;
}
