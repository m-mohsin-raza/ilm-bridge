import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Clock, Globe, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { KindTag } from "@/components/calendar-view";
import { IconTile } from "@/components/icon-tile";
import type { Tone } from "@/components/tones";
import { eventDays } from "@/lib/calendar";
import { getPublicSchool } from "@/lib/data";

export const metadata: Metadata = { title: "Our school" };

const CARD = "rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6";
const BUTTON = "inline-flex h-[46px] items-center rounded-[10px] px-5 text-sm font-semibold";

/** The school's own page. Everyone can open it, so it only shows what the school chose to publish. */
async function SchoolPage() {
  const page = await getPublicSchool();
  if (!page) redirect("/login");
  const { details: d, events } = page;
  const managers = d.managers.length > 0 ? d.managers : d.head ? [{ name: d.head, role: "Principal" }] : [];
  const contact: { icon: LucideIcon; tone: Tone; label: string; text: string; href?: string }[] = [
    { icon: Phone, tone: "green" as const, label: "Phone", text: d.phone, href: `tel:${d.phone.replace(/[^\d+]/g, "")}` },
    { icon: Phone, tone: "green" as const, label: "Second phone", text: d.otherPhone, href: `tel:${d.otherPhone.replace(/[^\d+]/g, "")}` },
    { icon: Mail, tone: "blue" as const, label: "Email", text: d.email, href: `mailto:${d.email}` },
    { icon: Globe, tone: "navy" as const, label: "Website", text: d.website.replace(/^https?:\/\//, "").replace(/\/$/, ""), href: d.website },
    { icon: MapPin, tone: "red" as const, label: "Address", text: d.address },
    { icon: Clock, tone: "amber" as const, label: "School hours", text: d.timings },
  ].filter((c) => c.text);

  return (
    <main className="min-h-svh bg-[#f7f9fd]">
      <header className="bg-[#0c2d6f] px-[22px] py-12 text-white md:py-16">
        <div className="mx-auto max-w-[1100px]">
          <h1 dir="auto" className="text-[34px] font-bold leading-tight md:text-[46px]">{d.name}</h1>
          {d.about ? <p dir="auto" className="mt-4 max-w-[680px] whitespace-pre-line text-[17px] leading-8 text-[#dbe6fb]">{d.about}</p> : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login/teacher" className={`${BUTTON} bg-white text-[#0c2d6f] hover:bg-[#e6efff]`}>Teacher login</Link>
            <Link href="/login/school" className={`${BUTTON} border border-white/40 text-white hover:bg-white/10`}>School login</Link>
          </div>
          {d.admissionsOpen ? <p className="mt-6 text-[17px]">Admissions are open. <Link href="/admission" className="font-semibold text-white underline underline-offset-4">Fill in the admission form</Link></p> : null}
          <p className="mt-4 text-sm text-[#c4d3f0]">Parents do not need a login. Open the link in the message from the teacher.</p>
        </div>
      </header>
      <div className="mx-auto max-w-[1144px] space-y-5 px-[22px] py-8">
        {managers.length > 0 ? (
          <section className={CARD}>
            <h2 className="text-[20px] font-bold text-[#0c2d6f]">Who manages the school</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {managers.map((m, i) => (
                <li key={`${m.name}-${i}`} className="flex items-center gap-3 rounded-[12px] bg-[#f7f9fd] p-4">
                  <Avatar name={m.name} photo={null} className="size-12 bg-[#ffeed3] text-[#8d5406]" />
                  <span className="min-w-0"><span dir="auto" className="block font-semibold text-[#131f35] [overflow-wrap:anywhere]">{m.name}</span><span dir="auto" className="block text-sm text-[#586478]">{m.role}</span></span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <div className="grid items-start gap-5 md:grid-cols-2">
          {contact.length > 0 ? (
            <section className={CARD}>
              <h2 className="text-[20px] font-bold text-[#0c2d6f]">Contact</h2>
              <ul className="mt-4 space-y-4">
                {contact.map((c) => (
                  <li key={c.label} className="flex items-center gap-3">
                    <IconTile icon={c.icon} tone={c.tone} />
                    <span className="min-w-0"><span className="block text-sm text-[#586478]">{c.label}</span>{c.href ? <a href={c.href} rel="noreferrer" className="font-medium text-[#1448b0] hover:underline [overflow-wrap:anywhere]">{c.text}</a> : <span dir="auto" className="text-[#131f35]">{c.text}</span>}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {events.length > 0 ? (
            <section className={CARD}>
              <h2 className="flex items-center gap-3 text-[20px] font-bold text-[#0c2d6f]"><IconTile icon={CalendarDays} tone="green" />Coming up</h2>
              <ul className="mt-3 divide-y divide-[#e2e6ee]">
                {events.map((e) => <li key={e.id} className="flex items-start justify-between gap-3 py-3"><span className="min-w-0"><span dir="auto" className="block font-medium text-[#131f35]">{e.title}</span><span className="block text-sm text-[#586478]">{eventDays(e)}</span></span><KindTag kind={e.kind} /></li>)}
              </ul>
            </section>
          ) : null}
        </div>
        <p className="pt-2 text-center text-sm text-[#586478]">Made with ilm-Bridge</p>
      </div>
    </main>
  );
}

export default function AboutPage() {
  return <Suspense fallback={<div aria-hidden="true" className="min-h-svh bg-white" />}><SchoolPage /></Suspense>;
}
