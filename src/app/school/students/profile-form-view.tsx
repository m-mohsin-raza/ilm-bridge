"use client";

import { PageTitle } from "@/components/icon-tile";
import { GraduationCap } from "lucide-react";
import { useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import type { School } from "@/lib/school";
import { saveStudent } from "@/lib/school-actions";
import { BLOOD_GROUPS, checkProfile, GENDERS, RELATIONS, type ProfileForm, type SchoolStudent } from "@/lib/student-profile";
import type { Lang } from "@/lib/types";
import { BOX, ErrorText, Field, Select } from "../form-parts";
import { useSave } from "../use-save";

type Errors = Partial<Record<keyof ProfileForm, string>>;
type TextBox = Exclude<keyof ProfileForm, "classId" | "language" | ChoiceBox>;
type ChoiceBox = "gender" | "relation" | "bloodGroup";

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#131f35]">{title}</h2>
      {text ? <p className="mt-1 text-sm text-[#586478]">{text}</p> : null}
      <div className="mt-5 grid items-start gap-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

/** Adds a student (id is null) or changes one. */
export function ProfileFormView({ id, form: saved, classes, students: all, request = null, admission = null }: { id: string | null; form: ProfileForm; classes: School["classes"]; students: SchoolStudent[]; request?: { id: string; teacherName: string } | null; admission?: { id: string; classWanted: string } | null }) {
  const router = useRouter();
  const students = all.filter((s) => s.status === "active"); // who left does not block a roll number
  const nextRoll = (classId: string) => String(Math.max(0, ...students.filter((s) => s.classId === classId).map((s) => s.rollNo)) + 1);
  const [first] = useState<ProfileForm>(() => ({ ...saved, rollNo: saved.rollNo || nextRoll(saved.classId) }));
  const [form, setForm] = useState(first);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const { error, setError, isPending, save } = useSave();
  const formRef = useRef<HTMLFormElement>(null);
  const changed = (Object.keys(form) as (keyof ProfileForm)[]).some((box) => form[box] !== first[box]);
  useWarnBeforeLeaving(changed && !isPending && !done);
  const back = request ? "/school/requests" : admission ? "/school/admissions" : id ? `/school/students/${id}` : "/school/students";

  function change(box: keyof ProfileForm, value: string) {
    setForm((current) => ({ ...current, [box]: value }));
    setErrors((current) => ({ ...current, [box]: undefined }));
  }

  function changeClass(classId: string) {
    // Back in the old class, the old roll number is right again.
    setForm({ ...form, classId, rollNo: id && classId === first.classId ? first.rollNo : nextRoll(classId) });
    setErrors((current) => ({ ...current, rollNo: undefined }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const checked = checkProfile(form);
    const found: Errors = checked.ok ? {} : checked.errors;
    const same = students.find((s) => s.id !== id && s.classId === form.classId && s.rollNo === Number(form.rollNo));
    if (same) found.rollNo ??= `Roll ${same.rollNo} is ${same.name}.`;
    setErrors(found);
    setError(null);
    const [wrong] = Object.keys(found);
    if (wrong) return formRef.current?.querySelector<HTMLElement>(`#${wrong}`)?.focus();
    save(() => saveStudent(id, form, request?.id, admission?.id), id ? "Changes saved" : `${form.name.trim()} was added`, (result) => {
      setDone(true);
      router.push(`/school/students/${result.id}`);
    });
  }

  function text(box: TextBox, label: string, input: ComponentProps<"input"> = {}) {
    return (
      <Field id={box} label={label}>
        <Input id={box} autoComplete="off" value={form[box]} onChange={(e) => change(box, e.target.value)} aria-invalid={Boolean(errors[box])} aria-describedby={errors[box] ? `${box}-error` : undefined} {...input} className={BOX} />
        {errors[box] ? <p id={`${box}-error`} role="alert" className="text-sm text-[#b02a2d]">{errors[box]}</p> : null}
      </Field>
    );
  }

  function choice(box: ChoiceBox, label: string, options: readonly string[]) {
    return (
      <Field id={box} label={label}>
        <Select id={box} value={form[box]} onChange={(e) => change(box, e.target.value)}>
          <option value="">Not given</option>
          {options.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}
        </Select>
      </Field>
    );
  }

  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8">
      <PageTitle icon={GraduationCap} tone="navy">{id ? `Edit ${saved.name}` : "Add a student"}</PageTitle>
      {request ? <p className="mt-2 text-sm text-[#586478]">{request.teacherName} asked for this student. Check the details with your admission register, then add the student.</p> : admission ? <p className="mt-2 text-sm text-[#586478]">From the admission form. The parent wants {admission.classWanted}. Check the details and choose the section. Saving accepts the form.</p> : id ? null : <p className="mt-2 text-sm text-[#586478]">Adding a whole class? <Link href={`/school/students/import?class=${form.classId}`} className="font-medium text-[#1957d2] hover:underline">Add many students from a file</Link></p>}
      <form ref={formRef} onSubmit={submit} noValidate className="mt-6">
        <fieldset disabled={isPending} className="space-y-5">
          <Section title="Student">
            {text("name", "Full name", { maxLength: 60 })}
            {text("rollNo", "Roll number", { inputMode: "numeric", maxLength: 3 })}
            <Field id="classId" label="Class and section">
              <Select id="classId" value={form.classId} onChange={(e) => changeClass(e.target.value)}>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              {id && form.classId !== first.classId ? <p className="text-sm text-[#586478]">The marks, attendance and messages move with the student.</p> : null}
            </Field>
            {choice("gender", "Girl or boy (optional)", GENDERS)}
            {text("dateOfBirth", "Date of birth (optional)", { type: "date" })}
          </Section>
          <Section title="Parent" text="This is the person who gets the messages about the child.">
            {text("parentName", "Parent's name", { maxLength: 60 })}
            {choice("relation", "Relation to the student (optional)", RELATIONS)}
            {text("parentPhone", "WhatsApp number", { type: "tel", inputMode: "tel", placeholder: "0300 1234567", maxLength: 20 })}
            {id && form.parentPhone !== first.parentPhone ? <p className="text-sm text-[#586478] md:self-end">With a new number, the old parent link stops. The next message brings a new one.</p> : null}
            {text("otherPhone", "Second number (optional)", { type: "tel", inputMode: "tel", placeholder: "0300 7654321", maxLength: 20 })}
            <Field id="language" label="Language for messages">
              <Select id="language" value={form.language} onChange={(e) => change("language", e.target.value as Lang)}>
                <option value="ur">Urdu</option>
                <option value="en">English</option>
              </Select>
            </Field>
          </Section>
          <Section title="School record" text="You can leave these empty. Only the school sees them.">
            {text("admissionNo", "Admission number", { maxLength: 30 })}
            {text("admissionDate", "Admission date", { type: "date" })}
            {text("previousSchool", "Previous school", { maxLength: 100 })}
            {text("address", "Address", { maxLength: 200 })}
            {choice("bloodGroup", "Blood group", BLOOD_GROUPS)}
            {text("medicalNote", "Health note, like an allergy", { maxLength: 300 })}
          </Section>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <div className="mt-6 flex gap-3">
          <Button type="submit" disabled={isPending} className="h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : id ? "Save changes" : "Add student"}</Button>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => { if (!changed || window.confirm("Leave without saving?")) router.push(back); }} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
        </div>
      </form>
    </main>
  );
}
