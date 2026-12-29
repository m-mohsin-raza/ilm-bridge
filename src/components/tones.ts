// The colours of ilm-Bridge. Each thing keeps its colour in every portal:
// attendance is green, marks are blue, students are navy, staff and money are amber, and problems are red.

export type Tone = "blue" | "navy" | "green" | "amber" | "red";

/** soft: behind an icon. line: for charts. menu: an icon on the navy menu. text: the icon alone on white. */
export const TONES: Record<Tone, { soft: string; line: string; menu: string; text: string }> = {
  blue: { soft: "bg-[#e6efff] text-[#1957d2]", line: "#1957d2", menu: "text-[#9dc0ff]", text: "text-[#1957d2]" },
  navy: { soft: "bg-[#0c2d6f] text-white", line: "#0c2d6f", menu: "text-white", text: "text-[#0c2d6f]" },
  green: { soft: "bg-[#e1f7e7] text-[#1b683e]", line: "#2e8b57", menu: "text-[#8fdcaa]", text: "text-[#1b683e]" },
  amber: { soft: "bg-[#ffeed3] text-[#8d5406]", line: "#c77d14", menu: "text-[#f3c676]", text: "text-[#8d5406]" },
  red: { soft: "bg-[#feebe9] text-[#b02a2d]", line: "#b02a2d", menu: "text-[#ffb3ad]", text: "text-[#b02a2d]" },
};
