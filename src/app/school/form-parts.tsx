import type { ComponentProps, ReactNode } from "react";
import { Label } from "@/components/ui/label";

export const BOX = "h-[46px] w-full rounded-[10px] bg-white px-3 text-base";
export const BUTTON_LINK = "inline-flex h-[46px] items-center justify-center rounded-[10px] bg-[#1957d2] px-5 text-sm font-semibold text-white hover:bg-[#1448b0]";
export const TEXT_BUTTON = "text-sm font-medium text-[#1957d2] hover:underline disabled:opacity-50";

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className="text-sm text-[#131f35]">{label}</Label>
      {children}
    </div>
  );
}

export function Select(props: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={`${BOX} border border-input text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20 disabled:opacity-60`}
    />
  );
}

export function ErrorText({ children }: { children: string | null }) {
  return children ? <p role="alert" className="mt-4 rounded-[10px] bg-[#feebe9] p-3 text-[15px] text-[#b02a2d]">{children}</p> : null;
}
