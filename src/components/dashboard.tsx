import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ChartPoint } from "./charts";
import { IconTile } from "./icon-tile";
import { TONES, type Tone } from "./tones";

// The parts that the school and teacher dashboards share.

export function Card({ title, note, icon, tone = "blue", action, className = "", children }: { title: string; note?: string; icon?: LucideIcon; tone?: Tone; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-[16px] border border-[#e2e6ee] bg-white p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {icon ? <IconTile icon={icon} tone={tone} /> : null}
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold leading-snug text-[#131f35]">{title}</h2>
            {note ? <p className="mt-0.5 text-sm text-[#586478]">{note}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[#586478]">{children}</p>;
}

export type Stat = { label: string; value: string; note: string; icon: LucideIcon; tone: Tone; href?: string };

export function StatTiles({ stats }: { stats: Stat[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 2xl:grid-cols-6">
      {stats.map(({ label, value, note, icon, tone, href }) => {
        const inside = (
          <>
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm text-[#586478]">{label}</span>
              <IconTile icon={icon} tone={tone} />
            </span>
            <span className="mt-2 block text-[26px] font-bold leading-tight text-[#0c2d6f]">{value}</span>
            <span className="mt-1 block text-[13px] leading-5 text-[#586478]">{note}</span>
          </>
        );
        const box = "block h-full rounded-[16px] border border-[#e2e6ee] bg-white p-4";
        return <li key={label}>{href ? <Link href={href} className={`${box} hover:border-[#1957d2]`}>{inside}</Link> : <div className={box}>{inside}</div>}</li>;
      })}
    </ul>
  );
}

/** Side by side bars that always show their number. */
export function BarList({ data, unit = "", max, tone = "blue" }: { data: ChartPoint[]; unit?: string; max?: number; tone?: Tone }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={[d.label, `${d.value}${unit}`, d.note].filter(Boolean).join(", ")}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-[#131f35]">{d.label}</span>
            <span className="shrink-0 font-semibold text-[#131f35]">{d.value}{unit}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-r-[4px] bg-[#edf1f8]"><div className="h-full rounded-r-[4px]" style={{ width: `${(d.value / top) * 100}%`, backgroundColor: TONES[tone].line }} /></div>
        </li>
      ))}
    </ul>
  );
}

const PARTS = [
  { key: "atRisk", label: "At risk", color: "bg-[#b02a2d]" },
  { key: "needHelp", label: "Need help", color: "bg-[#e9b45c]" },
  { key: "onTrack", label: "On track", color: "bg-[#2e8b57]" },
] as const;
export type StatusCounts = Record<(typeof PARTS)[number]["key"], number>;

export function StatusLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#586478]">
      {PARTS.map((p) => <li key={p.key} className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-2.5 rounded-[2px] ${p.color}`} />{p.label}</li>)}
    </ul>
  );
}

/** The parts of one class, or of all students. */
export function StatusBar({ counts }: { counts: StatusCounts }) {
  const text = PARTS.map((p) => `${counts[p.key]} ${p.label.toLowerCase()}`).join(", ");
  return (
    <div role="img" aria-label={text} title={text} className="flex h-4 gap-[2px] overflow-hidden rounded-[4px]">
      {PARTS.map((p) => (counts[p.key] > 0 ? <span key={p.key} className={p.color} style={{ flexGrow: counts[p.key], flexBasis: 0 }} /> : null))}
    </div>
  );
}

/** The same numbers as the chart, for anyone who cannot read the chart. */
export function AsTable({ data, unit = "", head }: { data: ChartPoint[]; unit?: string; head: [string, string] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium text-[#1957d2]">Show as a table</summary>
      <table className="mt-2 w-full text-left">
        <thead className="text-[#586478]"><tr>{head.map((h) => <th key={h} className="py-1.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-[#e2e6ee] text-[#131f35]">{data.map((d) => <tr key={d.label}><td className="py-1.5">{d.label}</td><td className="py-1.5">{d.value}{unit}</td></tr>)}</tbody>
      </table>
    </details>
  );
}
