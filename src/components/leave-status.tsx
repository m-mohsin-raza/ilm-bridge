import { fullDate } from "@/lib/messages";
import { leaveDays, type Leave, type LeaveStatus } from "@/lib/leave";

const STATUS: Record<LeaveStatus, [string, string]> = {
  pending: ["Waiting", "bg-[#ffeed3] text-[#8d5406]"],
  approved: ["Approved", "bg-[#e1f7e7] text-[#1b683e]"],
  declined: ["Not approved", "bg-[#feebe9] text-[#b02a2d]"],
};

export function LeaveStatusTag({ status }: { status: LeaveStatus }) {
  const [label, colour] = STATUS[status];
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${colour}`}>{label}</span>;
}

/** "4 January 2027" or "4 January 2027 to 6 January 2027 (3 days)". */
export function leaveDates({ from, to }: Pick<Leave, "from" | "to">): string {
  return from === to ? fullDate(from) : `${fullDate(from)} to ${fullDate(to)} (${leaveDays(from, to).length} days)`;
}
