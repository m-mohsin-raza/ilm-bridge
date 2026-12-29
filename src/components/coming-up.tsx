import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { eventDays, upcoming, type CalendarEvent } from "@/lib/calendar";
import { KindTag } from "./calendar-view";
import { Card, Empty } from "./dashboard";

/** The next days of the academic calendar, for a dashboard. */
export function ComingUp({ events, today, href, count = 4 }: { events: CalendarEvent[]; today: string; href: string; count?: number }) {
  const next = upcoming(events, today, count);
  return (
    <Card title="Coming up" icon={CalendarDays} tone="green" action={<Link href={href} className="shrink-0 text-sm font-medium text-[#1957d2] hover:underline">Calendar</Link>}>
      {next.length === 0 ? <Empty>Nothing in the academic calendar yet.</Empty> : (
        <ul className="divide-y divide-[#e2e6ee]">
          {next.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="min-w-0"><span dir="auto" className="block truncate text-[15px] font-medium text-[#131f35]">{e.title}</span><span className="block text-[13px] text-[#586478]">{eventDays(e)}</span></span>
              <KindTag kind={e.kind} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
