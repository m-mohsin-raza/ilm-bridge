"use client";

import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return <Button type="button" onClick={() => window.print()} className="h-[46px] rounded-[10px] px-6">{label}</Button>;
}
