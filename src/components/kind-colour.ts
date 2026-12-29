import type { EventKind } from "@/lib/calendar";

/** The colour of each kind of day, in every calendar. */
export const KIND_COLOUR: Record<EventKind, string> = {
  term: "bg-[#0c2d6f] text-white",
  exam: "bg-[#feebe9] text-[#b02a2d]",
  holiday: "bg-[#e1f7e7] text-[#1b683e]",
  meeting: "bg-[#ffeed3] text-[#8d5406]",
  event: "bg-[#e6efff] text-[#1448b0]",
};
