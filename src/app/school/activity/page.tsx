import { Suspense } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { AREA_LABEL, isArea, type Activity, type Area } from "@/lib/activity";
import { getActivity, getPeople } from "@/lib/data";
import { momentInPakistan } from "@/lib/messages";
import { Field, Select } from "../form-parts";
import { LoadingCards } from "../loading-cards";

type Search = PageProps<"/school/activity">["searchParams"];
const one = (value: string | string[] | undefined) => (typeof value === "string" && value ? value : null);
const COLOUR: Record<Area, string> = {
  attendance: "bg-[#e1f7e7] text-[#1b683e]", marks: "bg-[#e6efff] text-[#1448b0]", students: "bg-[#0c2d6f] text-white", classes: "bg-[#e1f7e7] text-[#1b683e]",
  staff: "bg-[#ffeed3] text-[#8d5406]", fees: "bg-[#ffeed3] text-[#8d5406]", calendar: "bg-[#e1f7e7] text-[#1b683e]", notices: "bg-[#feebe9] text-[#b02a2d]",
  messages: "bg-[#ffeed3] text-[#8d5406]", school: "bg-[#e6efff] text-[#1448b0]",
};

/** The lines of each day together. They are already sorted. */
function byDay(lines: Activity[]) {
  const days = new Map<string, (Activity & { time: string })[]>();
  for (const line of lines) {
    const { day, time } = momentInPakistan(line.at, "en");
    days.set(day, [...(days.get(day) ?? []), { ...line, time }]);
  }
  return [...days];
}

async function ActivityData({ searchParams }: { searchParams: Search }) {
  const search = await searchParams;
  const area = one(search.area);
  const people = await getPeople();
  const person = people.find((p) => p.id === one(search.person))?.id ?? null;
  const before = one(search.before);
  const filter = { person, area: area && isArea(area) ? area : null, before: before && !Number.isNaN(Date.parse(before)) ? before : null };
  const { lines, older } = await getActivity(filter);
  const olderLink = older && `/school/activity?${new URLSearchParams({ ...(filter.person ? { person: filter.person } : {}), ...(filter.area ? { area: filter.area } : {}), before: older })}`;

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px]">
        <PageTitle icon={History} tone="navy">Activity record</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">Who changed what, and when. Nobody can change or delete these lines in the app.</p>
        <form action="/school/activity" className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-[240px]"><Field id="person" label="Person"><Select key={person} id="person" name="person" defaultValue={person ?? ""}><option value="">Everyone</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field></div>
          <div className="w-full sm:w-[220px]"><Field id="area" label="About"><Select key={filter.area} id="area" name="area" defaultValue={filter.area ?? ""}><option value="">Everything</option>{Object.entries(AREA_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field></div>
          <Button type="submit" variant="outline" className="h-[46px] rounded-[10px] px-6">Show</Button>
        </form>
        {lines.length === 0 ? <p className="mt-6 rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-[15px] text-[#586478]">{filter.person || filter.area || filter.before ? "Nothing found." : "Nothing yet. Changes from now on appear here."}</p> : null}
        {byDay(lines).map(([day, items]) => (
          <section key={day} className="mt-6">
            <h2 className="mb-2 text-[17px] font-semibold text-[#131f35]">{day}</h2>
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee] bg-white">
              {items.map((line) => (
                <li key={line.id} className="grid gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:items-start">
                  <span className="text-sm leading-6 text-[#586478]">{line.time}</span>
                  <span className="min-w-0 text-[15px] leading-6 text-[#131f35] [overflow-wrap:anywhere]"><span className="font-semibold">{line.person}</span><span dir="auto" className="block">{line.what}</span></span>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${COLOUR[line.area]}`}>{AREA_LABEL[line.area]}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {olderLink ? <Link href={olderLink} className="mt-6 inline-block text-[15px] font-medium text-[#1957d2] hover:underline">Show older</Link> : null}
      </div>
    </main>
  );
}

export default function ActivityPage({ searchParams }: PageProps<"/school/activity">) {
  return <Suspense fallback={<LoadingCards />}><ActivityData searchParams={searchParams} /></Suspense>;
}
