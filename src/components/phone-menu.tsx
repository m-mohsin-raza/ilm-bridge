"use client";

import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function PhoneMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Open the menu" className="-mr-2 flex size-11 items-center justify-center rounded-[10px] text-[#0c2d6f] hover:bg-[#f7f9fd]"><Menu aria-hidden="true" className="size-6" /></SheetTrigger>
      <SheetContent side="left" className="gap-0 border-0 bg-[#0c2d6f] text-white [&_[data-slot=sheet-close]]:text-white [&_[data-slot=sheet-close]]:hover:bg-white/10">
        <SheetTitle className="px-6 py-5 text-lg font-semibold text-white">Menu</SheetTitle>
        {/* Closes when a link or a class is tapped, because the page changes behind it. */}
        <div className="flex min-h-0 flex-1 flex-col" onClick={(event) => { if ((event.target as Element).closest("a, [data-close-menu]")) setOpen(false); }}>{children}</div>
      </SheetContent>
    </Sheet>
  );
}
