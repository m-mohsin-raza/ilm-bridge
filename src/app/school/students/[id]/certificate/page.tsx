import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCertificate } from "@/lib/data";
import { rupees } from "@/lib/fees";
import { fullDate } from "@/lib/messages";
import { BOX, Field } from "../../../form-parts";
import { LoadingCards } from "../../../loading-cards";

type Props = PageProps<"/school/students/[id]/certificate">;
const words = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

async function CertificateData({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await getCertificate(id);
  if (!data) notFound();
  const { profile: { form, className, status, statusDate, statusNote }, photo, school, unpaid, today } = data;
  const conduct = words(query.conduct, 60) || "Good";
  const reason = words(query.reason, 120) || statusNote || "";
  const facts: [string, string][] = [
    ["Name of student", form.name], [form.relation === "mother" ? "Mother's name" : form.relation === "guardian" ? "Guardian's name" : "Father's name", form.parentName],
    ["Date of birth", form.dateOfBirth && fullDate(form.dateOfBirth)], ["Admission number", form.admissionNo], ["Date of admission", form.admissionDate && fullDate(form.admissionDate)],
    ["Last class", className], ["Date of leaving", statusDate ? fullDate(statusDate) : ""], ["Reason for leaving", reason], ["Conduct", conduct],
  ];
  const empty = facts.filter(([label, value]) => !value && label !== "Reason for leaving").map(([label]) => label.toLowerCase());
  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8 print:p-0">
      <div className="space-y-4 print:hidden">
        <Link href={`/school/students/${id}`} className="text-[15px] font-medium text-[#1957d2] hover:underline">Back to {form.name}</Link>
        {status === "active" ? <p className="rounded-[12px] bg-[#ffeed3] p-4 text-[15px] text-[#131f35]">{form.name} still studies here. Mark the student as &quot;Left school&quot; first, so the certificate has the right date.</p> : null}
        {unpaid > 0 ? <p className="rounded-[12px] bg-[#feebe9] p-4 text-[15px] text-[#131f35]">Rs {rupees(unpaid)} of fees are not paid yet.</p> : null}
        {empty.length > 0 && status !== "active" ? <p className="text-sm text-[#8d5406]">Empty on the certificate: {empty.join(", ")}. <Link href={`/school/students/${id}/edit`} className="font-medium underline">Add the details</Link>.</p> : null}
        {status === "active" ? null : (
          <form className="flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-[180px]"><Field id="conduct" label="Conduct"><Input id="conduct" name="conduct" maxLength={60} defaultValue={conduct} className={BOX} /></Field></div>
            <div className="w-full sm:w-[280px]"><Field id="reason" label="Reason for leaving"><Input id="reason" name="reason" dir="auto" maxLength={120} defaultValue={reason} className={BOX} /></Field></div>
            <Button type="submit" variant="outline" className="h-[46px] rounded-[10px] px-5">Show</Button>
            <PrintButton />
          </form>
        )}
      </div>
      {status === "active" ? null : (
        <article className="mt-6 rounded-[16px] border-2 border-[#0c2d6f] bg-white p-6 text-[#131f35] md:p-12 print:mt-0 print:rounded-none">
          <header className="flex items-start justify-between gap-6">
            <div>
              <p dir="auto" className="text-[26px] font-bold text-[#0c2d6f]">{school.name}</p>
              <p dir="auto" className="mt-1 text-sm text-[#586478]">{[school.address, school.phone].filter(Boolean).join(", ")}</p>
              <h1 className="mt-6 text-[24px] font-semibold">School leaving certificate</h1>
            </div>
            {photo ? <Avatar name={form.name} photo={photo} className="size-24 rounded-[10px]" /> : null}
          </header>
          <p className="mt-6 text-[16px] leading-8">This is to certify that <strong>{form.name}</strong> was a student of this school, as written in the school record.</p>
          <dl className="mt-6 divide-y divide-[#e2e6ee] border-y border-[#e2e6ee] text-[15px]">
            {facts.map(([label, value]) => <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-4 py-2.5"><dt className="text-[#586478]">{label}</dt><dd dir="auto" className="font-medium [overflow-wrap:anywhere]">{value || "—"}</dd></div>)}
          </dl>
          <div className="mt-20 grid grid-cols-2 gap-10 text-sm text-[#586478]">
            <p className="border-t border-[#8e9ab0] pt-2">Date: {fullDate(today)}</p>
            <p className="border-t border-[#8e9ab0] pt-2">Principal{school.head ? `: ${school.head}` : ""}</p>
          </div>
        </article>
      )}
    </main>
  );
}

export default function CertificatePage(props: Props) {
  return <Suspense fallback={<LoadingCards />}><CertificateData {...props} /></Suspense>;
}
