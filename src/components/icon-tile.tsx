import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TONES, type Tone } from "./tones";

export function IconTile({ icon: Icon, tone, size = "size-9" }: { icon: LucideIcon; tone: Tone; size?: string }) {
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-[10px] ${size} ${TONES[tone].soft}`}><Icon className="size-[18px]" /></span>;
}

/** The title of a page, with the icon it has in the menu. */
export function PageTitle({ icon, tone, children }: { icon: LucideIcon; tone: Tone; children: ReactNode }) {
  return (
    <h1 className="flex items-center gap-3 text-[28px] font-bold leading-tight text-[#0c2d6f] md:text-[32px]">
      <IconTile icon={icon} tone={tone} size="size-11" />
      <span className="min-w-0">{children}</span>
    </h1>
  );
}
