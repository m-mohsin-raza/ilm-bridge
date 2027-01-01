"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { TeacherClass } from "@/lib/auth";
import { chooseClass } from "@/lib/actions";
import { menuText } from "@/lib/menu-language";
import { SUBJECT_URDU } from "@/lib/subjects";
import type { Lang } from "@/lib/types";

/** Every class of this teacher, in the side menu. A tap opens the dashboard of that class. */
export function ClassMenu({ classId, classes, language }: { classId: string; classes: TeacherClass[]; language: Lang }) {
  const isUrdu = language === "ur";
  const urdu = isUrdu ? "font-urdu leading-[2.2]" : "";
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const open = (id: string) => startTransition(async () => {
    try {
      if (id !== classId) await chooseClass(id);
      router.push("/teacher");
    } catch {
      toast.error("The class did not open. Check your internet and try again.");
    }
  });

  return (
    <section aria-labelledby="my-classes" className="mt-4 border-t border-white/15 pt-4">
      <h2 id="my-classes" className={`px-3 pb-1.5 text-[13px] font-medium text-[#c4d3f0] ${urdu}`}>{menuText("My classes", language)}</h2>
      <ul className="space-y-1">
        {classes.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              data-close-menu
              disabled={isPending}
              aria-current={c.id === classId ? "true" : undefined}
              onClick={() => open(c.id)}
              className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-start disabled:opacity-60 ${c.id === classId ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${c.id === classId ? "bg-[#8fdcaa]" : "border border-[#c4d3f0]"}`} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium text-white">{c.name}</span>
                <span className={`block truncate text-[13px] text-[#c4d3f0] ${urdu}`}>{c.isClassTeacher ? menuText("Class teacher", language) : c.subjects.map((s) => (isUrdu ? SUBJECT_URDU[s] : s)).join(isUrdu ? "، " : ", ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
