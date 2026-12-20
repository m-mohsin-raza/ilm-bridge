import type { Status } from "@/lib/types";

const statusStyle: Record<Status, string> = {
  at_risk: "bg-[#feebe9] text-[#b02a2d]",
  needs_help: "bg-[#ffeed3] text-[#8d5406]",
  on_track: "bg-[#e6efff] text-[#1448b0]",
};

const statusText: Record<Status, string> = {
  at_risk: "At risk",
  needs_help: "Needs help",
  on_track: "On track",
};

export function StatusTag({ status }: { status: Status }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[status]}`}>
      {statusText[status]}
    </span>
  );
}
