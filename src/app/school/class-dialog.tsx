"use client";

import { ABOUT_POSITION } from "@/lib/positions";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { className, GRADES, NO_TEACHERS, SECTIONS, splitName, type ClassDetails, type School, type SchoolClass, type SchoolTeacher } from "@/lib/school";
import { addClass, editClass } from "@/lib/school-actions";
import { rowProblems, type StudentDraft } from "@/lib/student-list";
import { SUBJECTS, USUAL_SUBJECTS, type Subject } from "@/lib/subjects";
import type { Lang } from "@/lib/types";
import { BOX, ErrorText, Field, Select } from "./form-parts";
import { StudentFile } from "./student-file";
import { TimetableEditor } from "./timetable-editor";
import { useSave } from "./use-save";

const NOBODY = new Map<number, string>();

function Part({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="border-t border-[#e2e6ee] py-5">
      <h3 className="text-[17px] font-semibold text-[#131f35]">{title}</h3>
      {text ? <p className="mt-1 text-sm text-[#586478]">{text}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** teachers are only those who may get this job. Whoever has it now stays in the list. */
function TeacherSelect({ id, label, value, teachers, onChange }: {
  id: string; label: string; value: string | null; teachers: SchoolTeacher[]; onChange: (id: string | null) => void;
}) {
  return (
    <Field id={id} label={label}>
      <Select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Choose later</option>
        {teachers.filter((t) => t.active || t.id === value).map((t) => (
          <option key={t.id} value={t.id}>{t.name}{t.position === "teacher" ? "" : `, ${ABOUT_POSITION[t.position].label}`}{t.active ? "" : " (turned off)"}</option>
        ))}
      </Select>
    </Field>
  );
}

/** The next free section of the last class, so a new class never starts with a name that exists. */
function freeName(classes: SchoolClass[]) {
  const used = new Set(classes.map((c) => c.name));
  const { grade } = splitName(classes.at(-1)?.name ?? "");
  for (const g of [grade, ...GRADES]) {
    const section = SECTIONS.find((s) => !used.has(className({ grade: g, section: s })));
    if (section) return { grade: g, section };
  }
  return { grade, section: "A" };
}

/** Everything about one class in a popup. Nothing is saved before the button at the end. item is null for a new class. */
export function ClassDialog({ item, school: { classes, teachers }, onClose }: { item: SchoolClass | null; school: School; onClose: () => void }) {
  const [first] = useState<ClassDetails>(() => item
    ? { ...splitName(item.name), room: item.room, taught: item.taught, classTeacher: item.classTeacher, subjects: item.subjects, timetable: item.timetable }
    : { ...freeName(classes), room: "", taught: USUAL_SUBJECTS, classTeacher: null, subjects: NO_TEACHERS, timetable: [] });
  const [form, setForm] = useState(first);
  const [students, setStudents] = useState<StudentDraft[]>([]);
  const [language, setLanguage] = useState<Lang>("ur");
  const [reading, setReading] = useState(false);
  const { error, isPending, save } = useSave();

  const name = className(form);
  const exists = classes.some((c) => c.id !== item?.id && c.name === name);
  const changed = form !== first || students.length > 0;
  const wrongRows = rowProblems(students, NOBODY).filter(Boolean).length;
  const others = classes.filter((c) => c.id !== item?.id);
  useWarnBeforeLeaving(changed && !isPending);

  const set = (part: Partial<ClassDetails>) => setForm((current) => ({ ...current, ...part }));

  function toggle(subject: Subject) {
    const isTaught = form.taught.includes(subject);
    set({
      taught: SUBJECTS.filter((s) => (s === subject ? !isTaught : form.taught.includes(s))),
      subjects: { ...form.subjects, [subject]: isTaught ? null : form.subjects[subject] },
      timetable: isTaught ? form.timetable.map((p) => ({ ...p, subjects: p.subjects.map((s) => (s === subject ? null : s)) })) : form.timetable,
    });
  }

  function close() {
    if (isPending || (changed && !window.confirm("Close without saving?"))) return;
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (item) save(() => editClass(item.id, form), `${name} was saved`, onClose);
    else save(() => addClass(form, students, language), students.length > 0 ? `${name} was added with ${students.length} students` : `${name} was added`, onClose);
  }

  const button = isPending ? "Saving..." : item ? "Save changes" : students.length > 0 ? `Add class and ${students.length} ${students.length === 1 ? "student" : "students"}` : "Add class";
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="block max-h-[94svh] overflow-y-auto rounded-[16px] p-5 text-base sm:max-w-[1080px] md:p-7">
        <DialogTitle className="pr-10 text-[22px] font-bold leading-tight text-[#0c2d6f]">{item ? `Edit ${item.name}` : "Add a class"}</DialogTitle>
        <DialogDescription className="mb-5 mt-1.5">{item ? "Nothing changes until you save." : "Only the class, section and subjects are needed. You can add the rest later."}</DialogDescription>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={isPending} className="min-w-0">
            <div className="grid grid-cols-2 gap-4 pb-5 md:grid-cols-4">
              <Field id="class-grade" label="Class">
                <Select id="class-grade" value={form.grade} onChange={(e) => set({ grade: e.target.value })}>{GRADES.map((g) => <option key={g}>{g}</option>)}</Select>
              </Field>
              <Field id="class-section" label="Section">
                <Select id="class-section" value={form.section} onChange={(e) => set({ section: e.target.value })}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</Select>
              </Field>
              <Field id="class-room" label="Room (optional)">
                <Input id="class-room" maxLength={30} autoComplete="off" placeholder="Room 12" value={form.room} onChange={(e) => set({ room: e.target.value })} className={BOX} />
              </Field>
              <TeacherSelect id="class-teacher" label="Class teacher (optional)" value={form.classTeacher} teachers={teachers.filter((t) => ABOUT_POSITION[t.position].canLead || t.id === form.classTeacher)} onChange={(classTeacher) => set({ classTeacher })} />
              {exists ? <p role="alert" className="col-span-full text-sm text-[#b02a2d]">{name} already exists. Choose another class or section.</p> : null}
            </div>

            <Part title="Subjects and teachers" text="Tick what this class studies. You can choose the teachers later.">
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map((subject) => (
                  <label key={subject} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm ${form.taught.includes(subject) ? "border-[#1957d2] bg-[#e6efff] text-[#131f35]" : "border-[#cdd3df] text-[#586478]"}`}>
                    <input type="checkbox" checked={form.taught.includes(subject)} onChange={() => toggle(subject)} className="size-4 accent-[#1957d2]" />{subject}
                  </label>
                ))}
              </div>
              {teachers.length === 0 ? <p className="mt-4 text-sm text-[#586478]">There are no teachers yet. Add them on the Staff page.</p> : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                  {form.taught.map((subject) => (
                    <TeacherSelect key={subject} id={`teacher-${subject.replace(/ /g, "-")}`} label={`${subject} teacher`} value={form.subjects[subject]} teachers={teachers.filter((t) => ABOUT_POSITION[t.position].portal === "teacher" || t.id === form.subjects[subject])} onChange={(id) => set({ subjects: { ...form.subjects, [subject]: id } })} />
                  ))}
                </div>
              )}
            </Part>

            <Part title="Timetable (optional)" text="Teachers and parents can see it too.">
              <TimetableEditor value={form.timetable} onChange={(timetable) => set({ timetable })} taught={form.taught} mine={{ name, subjects: form.subjects, timetable: form.timetable }} others={others} teachers={teachers} />
            </Part>

            {item ? null : (
              <Part title="Students (optional)" text="Add the whole class from one file. You check the list before it is saved.">
                <StudentFile rows={students} onChange={setStudents} taken={NOBODY} language={language} onLanguage={setLanguage} onBusy={setReading} />
              </Part>
            )}
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="submit" disabled={isPending || reading || exists || form.taught.length === 0 || wrongRows > 0} className="h-[46px] rounded-[10px] px-6">{button}</Button>
            <Button type="button" variant="outline" disabled={isPending} onClick={close} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
          </div>
          {wrongRows > 0 ? <p className="mt-3 text-sm text-[#b02a2d]">Correct or remove the red rows first.</p> : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
