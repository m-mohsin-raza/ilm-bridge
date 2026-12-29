"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { TONES, type Tone } from "./tones";

// One colour per chart, because each one shows one thing. Its title says what.
const GRID = "#e2e6ee";
const TICK = { fill: "#586478", fontSize: 12 };

/** note is a second line in the tooltip, such as "Class teacher: Miss Ayesha". */
export type ChartPoint = { label: string; value: number; note?: string };
type Props = { data: ChartPoint[]; label: string; unit?: string; height?: number; tone?: Tone };

function Tip({ active, payload, unit }: { active?: boolean; payload?: readonly { payload?: ChartPoint }[]; unit: string }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-2 text-[13px] shadow-md">
      <p className="text-[#586478]">{point.label}</p>
      <p className="font-semibold text-[#131f35]">{point.value}{unit}</p>
      {point.note ? <p className="text-[#586478]">{point.note}</p> : null}
    </div>
  );
}

/** How a percent changes over time. Only the last value is written on the line. */
export function TrendChart({ data, label, unit = "%", height = 230, tone = "blue" }: Props) {
  const colour = TONES[tone].line;
  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}${unit}`).join(", ")}`} dir="ltr">
      <ChartContainer config={{}} className="aspect-auto w-full" style={{ height }}>
        <AreaChart data={data} margin={{ top: 22, right: 30, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={TICK} tickMargin={8} minTickGap={24} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={TICK} width={42} tickFormatter={(v) => `${v}${unit}`} />
          <Tooltip cursor={{ stroke: "#8e9ab0" }} content={(p) => <Tip active={p.active} payload={p.payload} unit={unit} />} />
          <Area dataKey="value" type="linear" stroke={colour} strokeWidth={2} fill={colour} fillOpacity={0.1} isAnimationActive={false} dot={{ r: 4, fill: colour, fillOpacity: 1, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 6, fill: colour, stroke: "#fff", strokeWidth: 2 }}>
            <LabelList
              dataKey="value"
              content={({ x, y, value, index }) =>
                index === data.length - 1 ? <text x={Number(x)} y={Number(y) - 12} textAnchor="middle" fontSize={13} fontWeight={600} fill="#131f35">{value}{unit}</text> : null}
            />
          </Area>
        </AreaChart>
      </ChartContainer>
    </div>
  );
}

/** One bar for each class, with its number on top. max: 100 for percents, so a short bar really means a low one. */
export function ColumnChart({ data, label, unit = "", height = 230, max, tone = "blue" }: Props & { max?: number }) {
  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}${unit}`).join(", ")}`} className="overflow-x-auto" dir="ltr">
      <ChartContainer config={{}} className="aspect-auto w-full" style={{ height, minWidth: data.length * 44 }}>
        <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 4 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" interval={0} tickLine={false} axisLine={{ stroke: "#cdd3df" }} tick={TICK} tickMargin={8} />
          <YAxis hide domain={[0, max ?? "dataMax"]} />
          <Tooltip cursor={{ fill: "#f7f9fd" }} content={(p) => <Tip active={p.active} payload={p.payload} unit={unit} />} />
          <Bar dataKey="value" fill={TONES[tone].line} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList dataKey="value" position="top" fill="#131f35" fontSize={12} fontWeight={600} formatter={(v) => `${v}${unit}`} />
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}
