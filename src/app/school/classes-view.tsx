"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { addClass, assignTeachers, deleteClass, renameClass } from "@/lib/school-actions";
import { className, GRADES, SECTIONS, type Assignment, type ClassForm, type School, type SchoolClass, type SchoolTeacher } from "@/lib/school";
import { SUBJECTS } from "@/lib/subjects";
import { ErrorText, Field, Select, TEXT_BUTTON } from "./form-parts";
import { useSave } from "./use-save";

function NameBoxes({ id, form, onChange }: { id: string; form: ClassForm; onChange: (form: ClassForm) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field id={`${id}-grade`} label="Class">
        <Select id={`${id}-grade`} value={form.grade} onChange={(e) => onChange({ ...form, grade: e.target.value })}>
          {GRADES.map((grade) => <option key={grade}>{grade}</option>)}
        </Select>
      </Field>
      <Field id={`${id}-section`} label="Section">
        <Select id={`${id}-section`} value={form.section} onChange={(e) => onChange({ ...form, section: e.target.value })}>
          {SECTIONS.map((section) => <option key={section}>{section}</option>)}
        </Select>
      </Field>
    </div>
  );
}

function AddClass() {
  const [form, setForm] = useState<ClassForm>({ grade: "6", section: "B" });
  const { error, isPending, save } = useSave();

  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addClass(form), `${className(form)} was added`);
  }

  return (
    <form onSubmit={submit} className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#131f35]">Add a class</h2>
      <fieldset disabled={isPending} className="mt-4 grid gap-4 md:grid-cols-[320px_auto] md:items-end md:justify-start">
        <NameBoxes id="new" form={form} onChange={setForm} />
        <Button type="submit" className="h-[46px] rounded-[10px] px-6">{isPending ? "Adding..." : "Add class"}</Button>
      </fieldset>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

function TeacherSelect({ id, label, value, teachers, onChange }: {
  id: string; label: string; value: string | null; teachers: SchoolTeacher[]; onChange: (id: string | null) => void;
}) {
  return (
    <Field id={id} label={label}>
      <Select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Nobody yet</option>
        {teachers.filter((t) => t.active || t.id === value).map((t) => (
          <option key={t.id} value={t.id}>{t.name}{t.active ? "" : " (turned off)"}</option>
        ))}
      </Select>
    </Field>
  );
}

function ClassCard({ item, teachers }: { item: SchoolClass; teachers: SchoolTeacher[] }) {
  const { error, setError, isPending, save } = useSave();
  const [choice, setChoice] = useState<Assignment>({ classTeacher: item.classTeacher, subjects: item.subjects });
  const [open, setOpen] = useState<"rename" | "delete" | null>(null);
  const [, grade = "6", section = "A"] = /^Class (\d+)-([A-F])$/.exec(item.name) ?? [];
  const [name, setName] = useState<ClassForm>({ grade, section });
  const changed = choice.classTeacher !== item.classTeacher || SUBJECTS.some((s) => choice.subjects[s] !== item.subjects[s]);

  function show(next: typeof open) {
    setError(null);
    setName({ grade, section });
    setOpen(next);
  }

  return (
    <li className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div>
          <h3 className="text-lg font-semibold text-[#131f35]">{item.name}</h3>
          <p className="mt-1 text-sm text-[#586478]">{item.students === 0 ? "No students yet" : `${item.students} ${item.students === 1 ? "student" : "students"}`}</p>
        </div>
        <div className="flex gap-5">
          <Link href={`/school/classes/${item.id}`} className={TEXT_BUTTON}>Open class</Link>
          <button type="button" disabled={isPending} onClick={() => show("rename")} className={TEXT_BUTTON}>Rename</button>
          {item.students === 0 ? <button type="button" disabled={isPending} onClick={() => show("delete")} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button> : null}
        </div>
      </div>

      {open === "rename" ? (
        <form
          onSubmit={(event) => { event.preventDefault(); save(() => renameClass(item.id, name), `Renamed to ${className(name)}`, () => setOpen(null)); }}
          className="mt-4 rounded-[12px] bg-[#f7f9fd] p-4"
        >
          <fieldset disabled={isPending} className="grid gap-4 md:grid-cols-[320px_auto] md:items-end md:justify-start">
            <NameBoxes id={`rename-${item.id}`} form={name} onChange={setName} />
            <div className="flex gap-3">
              <Button type="submit" className="h-[46px] rounded-[10px] px-5">Save name</Button>
              <Button type="button" variant="outline" onClick={() => show(null)} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
            </div>
          </fieldset>
        </form>
      ) : null}

      {open === "delete" ? (
        <div className="mt-4 rounded-[12px] border border-[#f0c4c2] p-4">
          <p className="text-[15px] text-[#131f35]">Delete {item.name}? It has no students. This cannot be undone.</p>
          <div className="mt-3 flex gap-3">
            <Button type="button" disabled={isPending} onClick={() => save(() => deleteClass(item.id), `${item.name} was deleted`)} className="h-[42px] rounded-[10px] bg-[#b02a2d] px-5 hover:bg-[#8f2124]">Delete class</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={() => show(null)} className="h-[42px] rounded-[10px] px-5">Keep it</Button>
          </div>
        </div>
      ) : null}

      <form onSubmit={(event) => { event.preventDefault(); save(() => assignTeachers(item.id, choice), `Teachers saved for ${item.name}`); }} className="mt-5">
        <fieldset disabled={isPending} className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          <TeacherSelect id={`${item.id}-class`} label="Class teacher" value={choice.classTeacher} teachers={teachers} onChange={(classTeacher) => setChoice({ ...choice, classTeacher })} />
          {SUBJECTS.map((subject) => (
            <TeacherSelect
              key={subject}
              id={`${item.id}-${subject}`}
              label={subject}
              value={choice.subjects[subject]}
              teachers={teachers}
              onChange={(teacher) => setChoice({ ...choice, subjects: { ...choice.subjects, [subject]: teacher } })}
            />
          ))}
        </fieldset>
        <ErrorText>{error}</ErrorText>
        {changed ? <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save teachers"}</Button> : null}
      </form>
    </li>
  );
}

export function ClassesView({ school: { classes, teachers } }: { school: School }) {
  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <h1 className="text-[28px] font-bold leading-tight text-[#0c2d6f] md:text-[32px]">Classes</h1>
      <p className="mb-6 mt-2 max-w-2xl text-sm leading-6 text-[#586478]">
        The class teacher looks after students, attendance and messages. A subject teacher enters marks for that subject only.
      </p>
      <AddClass />
      {classes.length === 0 ? <p className="mt-6 text-[15px] text-[#586478]">No classes yet. Add the first one above.</p> : null}
      <ul className="mt-6 space-y-5">
        {classes.map((item) => <ClassCard key={item.id} item={item} teachers={teachers} />)}
      </ul>
    </main>
  );
}
