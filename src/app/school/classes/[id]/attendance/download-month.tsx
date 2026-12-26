"use client";

import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";
import type { MonthPage } from "@/lib/report-data";

export function DownloadMonth({ page }: { page: MonthPage & { month: string } }) {
  const download = () => downloadCsv(`attendance-${page.className.replace(/\s+/g, "-")}-${page.month}.csv`, [
    ["Roll No", "Name", ...page.dates, "Present", "Absent", "Leave", "Percent"],
    ...page.rows.map((r) => [r.rollNo, r.name, ...r.cells.map((c) => c?.[0].toUpperCase() ?? ""), r.count.present, r.count.absent, r.count.leave, r.count.percent ?? ""]),
  ]);
  return <Button type="button" variant="outline" onClick={download} className="h-[46px] rounded-[10px] px-5">Download for Excel</Button>;
}
