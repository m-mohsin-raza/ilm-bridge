"use client";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return <Button type="button" onClick={() => window.print()} className="h-[46px] rounded-[10px] px-6">Print or save as PDF</Button>;
}
