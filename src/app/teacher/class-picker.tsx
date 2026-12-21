"use client";

import { useTransition } from "react";
import { chooseClass } from "@/lib/actions";

/** Shown when a teacher has more than one class or section. */
export function ClassPicker({ classId, classes }: { classId: string; classes: { id: string; name: string }[] }) {
  const [isPending, startTransition] = useTransition();
  if (classes.length < 2) return null;
  return (
    <select
      aria-label="Choose a class"
      value={classId}
      disabled={isPending}
      onChange={(event) => {
        const id = event.target.value;
        startTransition(() => chooseClass(id));
      }}
      className="h-10 rounded-[10px] border border-[#cdd3df] bg-white px-3 text-sm font-medium text-[#131f35] disabled:opacity-60"
    >
      {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}
