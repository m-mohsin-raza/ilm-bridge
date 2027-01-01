"use client";

import { useTransition } from "react";
import { Languages } from "lucide-react";
import { toast } from "sonner";
import { setMenuLanguage } from "@/lib/menu-actions";
import type { Lang } from "@/lib/types";

/** Changes the side menu between English and Urdu. The button is written in the other language. */
export function MenuLanguageSwitch({ language }: { language: Lang }) {
  const [isPending, startTransition] = useTransition();
  const next = language === "ur" ? "en" : "ur";
  const change = () => startTransition(async () => {
    try {
      await setMenuLanguage(next);
    } catch {
      toast.error("The language did not change. Check your internet and try again.");
    }
  });
  return (
    <button type="button" lang={next} disabled={isPending} onClick={change} className={`flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#dbe6fb] hover:bg-white/10 disabled:opacity-60 ${next === "ur" ? "font-urdu" : "font-sans"}`}>
      <Languages aria-hidden="true" className="size-[18px] shrink-0" />{next === "ur" ? "اردو مینو" : "English menu"}
    </button>
  );
}
