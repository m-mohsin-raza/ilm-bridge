"use client";

import { PageTitle } from "@/components/icon-tile";
import { School as SchoolIcon } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { School, SchoolClass } from "@/lib/school";
import { deleteClass } from "@/lib/school-actions";
import { ClassDialog } from "./class-dialog";
import { ErrorText, TEXT_BUTTON } from "./form-parts";
import { useSave } from "./use-save";

function ClassCard({ item, teachers, onEdit }: { item: SchoolClass; teachers: School["teachers"]; onEdit: () => void }) {
  const { error, isPending, save } = useSave();
  const [asking, setAsking] = useState(false);
  const nameOf = (id: string | null) => teachers.find((t) => t.id === id)?.name;

  return (
    <li className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-lg font-semibold text-[#131f35]">{item.name}</h2>
          <p className="mt-1 text-sm text-[#586478]">
            {[item.students === 0 ? "No students yet" : `${item.students} ${item.students === 1 ? "student" : "students"}`, item.room, item.timetable.length > 0 ? "has a timetable" : "no timetable"].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="flex gap-5">
          <Link href={`/school/classes/${item.id}`} className={TEXT_BUTTON}>Open class</Link>
          <button type="button" disabled={isPending} onClick={onEdit} className={TEXT_BUTTON}>Edit</button>
          {item.students === 0 ? <button type="button" disabled={isPending} onClick={() => setAsking(true)} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button> : null}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4 lg:grid-cols-6">
        {[["Class teacher", nameOf(item.classTeacher)], ...item.taught.map((s) => [s, nameOf(item.subjects[s])])].map(([label, name]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-[#586478]">{label}</dt>
            <dd className={`mt-0.5 truncate text-[15px] ${name ? "text-[#131f35]" : "text-[#8d5406]"}`}>{name ?? "No teacher yet"}</dd>
          </div>
        ))}
      </dl>

      {asking ? (
        <div className="mt-4 rounded-[12px] border border-[#f0c4c2] p-4">
          <p className="text-[15px] text-[#131f35]">Delete {item.name}? It has no students. This cannot be undone.</p>
          <div className="mt-3 flex gap-3">
            <Button type="button" disabled={isPending} onClick={() => save(() => deleteClass(item.id), `${item.name} was deleted`)} className="h-[42px] rounded-[10px] bg-[#b02a2d] px-5 hover:bg-[#8f2124]">Delete class</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setAsking(false)} className="h-[42px] rounded-[10px] px-5">Keep it</Button>
          </div>
        </div>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function ClassesView({ school }: { school: School }) {
  const { classes, teachers } = school;
  const [open, setOpen] = useState<SchoolClass | "new" | null>(null);
  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle icon={SchoolIcon} tone="green">Classes</PageTitle>
        <Button type="button" onClick={() => setOpen("new")} className="h-[46px] rounded-[10px] px-6">Add class</Button>
      </div>
      <p className="mb-6 mt-2 max-w-2xl text-sm leading-6 text-[#586478]">
        The class teacher looks after students, attendance and messages. A subject teacher enters marks for that subject only.
      </p>
      {classes.length === 0 ? <p className="text-[15px] text-[#586478]">No classes yet. Add the first one.</p> : null}
      <ul className="space-y-5">
        {classes.map((item) => <ClassCard key={item.id} item={item} teachers={teachers} onEdit={() => setOpen(item)} />)}
      </ul>
      {open ? <ClassDialog item={open === "new" ? null : open} school={school} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}
