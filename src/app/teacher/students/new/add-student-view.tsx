"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { addStudent } from "@/lib/actions";
import { checkStudent, GRADES, mobileNumber, NEW_CLASS, newClassName, SECTIONS, type StudentErrors, type StudentForm } from "@/lib/new-student";

type ClassList = { rollNo: number; name: string }[];
type SchoolClass = { id: string; name: string; students: ClassList };
type ClassChoice = Pick<StudentForm, "classId" | "grade" | "section">;
type Box = "name" | "rollNo" | "parentName" | "parentPhone";
const BOXES: Box[] = ["name", "rollNo", "parentName", "parentPhone"]; // in the order on the page

const nextRoll = (classList: ClassList) => String(Math.max(0, ...classList.map((s) => s.rollNo)) + 1);
const emptyForm = (classId: string, classList: ClassList): StudentForm => ({
  classId, grade: "6", section: "B", name: "", rollNo: nextRoll(classList), parentName: "", parentPhone: "", language: "ur",
});
const SELECT = "h-[50px] w-full rounded-[10px] border border-input bg-white px-3 text-base text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20";

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#131f35]">{title}</h2>
      <p className="mt-1 text-sm text-[#586478]">{text}</p>
      <div className="mt-5 grid gap-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

export function AddStudentView({ currentClassId, classes }: { currentClassId: string; classes: SchoolClass[] }) {
  const router = useRouter();
  const [form, setForm] = useState(() => emptyForm(currentClassId, classes.find((c) => c.id === currentClassId)?.students ?? []));
  // Choosing "new" for a class the teacher already has means that class.
  const classFor = (choice: ClassChoice) =>
    classes.find((c) => (choice.classId === NEW_CLASS ? c.name.toLowerCase() === newClassName(choice).toLowerCase() : c.id === choice.classId));
  const students = classFor(form)?.students ?? [];
  const className = classFor(form)?.name ?? newClassName(form);
  const [errors, setErrors] = useState<StudentErrors>({});
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const started = Boolean(form.name.trim() || form.parentName.trim() || form.parentPhone.trim());
  useWarnBeforeLeaving(started && !isPending);

  const focusNext = useRef<Box | null>(null);
  useEffect(() => {
    if (isPending || !focusNext.current) return; // the boxes are locked while saving
    formRef.current?.querySelector<HTMLInputElement>(`#${focusNext.current}`)?.focus();
    focusNext.current = null;
  });

  function findErrors(): StudentErrors {
    const checked = checkStudent(form);
    const found = checked.ok ? {} : checked.errors;
    const sameRoll = students.find((s) => s.rollNo === Number(form.rollNo));
    if (sameRoll) found.rollNo ??= `Roll ${sameRoll.rollNo} is ${sameRoll.name}. Choose another number.`;
    return found;
  }

  function showErrors(found: StudentErrors) {
    setErrors(found);
    focusNext.current = BOXES.find((box) => found[box]) ?? null;
  }

  function change(box: Box, value: string) {
    setForm((current) => ({ ...current, [box]: value }));
    setErrors((current) => ({ ...current, [box]: undefined }));
  }

  function changeClass(choice: Partial<ClassChoice>) {
    const next = { ...form, ...choice };
    setForm({ ...next, rollNo: nextRoll(classFor(next)?.students ?? []) });
    setErrors((current) => ({ ...current, rollNo: undefined }));
  }

  function save(addAnother: boolean) {
    setFailed(false);
    const found = findErrors();
    if (Object.keys(found).length > 0) return showErrors(found);
    startTransition(async () => {
      try {
        const result = await addStudent(form);
        if (!result.ok) return showErrors(result.errors);
        toast.success(`${form.name.trim()} was added to ${className}`);
        if (!addAnother) return router.push(result.id ? `/teacher/students/${result.id}` : "/teacher");
        // The server sends the new class list. Until it arrives, the next number is worked out here.
        setForm({ ...form, name: "", parentName: "", parentPhone: "", rollNo: nextRoll([...students, { rollNo: Number(form.rollNo), name: "" }]) });
        setErrors({});
        focusNext.current = "name";
      } catch {
        setFailed(true);
      }
    });
  }

  function field(box: Box, label: string, hint: string | null, input: React.ComponentProps<"input">) {
    const error = errors[box];
    return (
      <div className="min-w-0 space-y-2">
        <Label htmlFor={box} className="text-sm text-[#131f35]">{label}</Label>
        <Input
          id={box}
          value={form[box]}
          onChange={(event) => change(box, event.target.value)}
          onBlur={() => { if (form[box].trim()) setErrors((current) => ({ ...current, [box]: findErrors()[box] })); }}
          aria-invalid={Boolean(error)}
          aria-describedby={`${box}-help`}
          autoComplete="off"
          required
          {...input}
          className={`h-[50px] rounded-[10px] bg-white px-3 text-base ${error ? "border-[#c62d3b] ring-1 ring-[#c62d3b]" : ""}`}
        />
        <p id={`${box}-help`} aria-live="polite" className={`min-h-5 text-sm ${error ? "text-[#b02a2d]" : "text-[#586478]"}`}>{error ?? hint}</p>
      </div>
    );
  }

  const number = mobileNumber(form.parentPhone);
  const phoneHint = number ? `WhatsApp messages will go to +92 ${number.slice(2, 5)} ${number.slice(5)}.` : "WhatsApp messages go to this number.";
  const leave = () => { if (!started || window.confirm("Leave without saving this student?")) router.push("/teacher"); };

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-44 md:pb-12">
      <form
        ref={formRef}
        noValidate
        onSubmit={(event: FormEvent) => { event.preventDefault(); save(false); }}
        className="mx-auto max-w-[760px] px-[22px]"
      >
        <header className="py-5 md:py-8">
          <div className="flex items-center gap-3">
            <button type="button" onClick={leave} aria-label={`Back to ${className}`} className="text-[#1957d2]">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5"><path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <h1 className="text-[26px] font-bold leading-tight text-[#0c2d6f] md:text-[32px]">Add a student</h1>
          </div>
          <p className="mt-2 text-sm text-[#586478]">{className} has {students.length === 0 ? "no students yet" : `${students.length} ${students.length === 1 ? "student" : "students"}`}. Please fill in every box.</p>
        </header>

        {failed ? <p role="alert" className="mb-5 rounded-[10px] bg-[#feebe9] p-4 text-[15px] text-[#b02a2d]">The student was not saved. What you typed is still here. Check your internet and try again.</p> : null}

        <fieldset disabled={isPending} className="space-y-5">
          <Section title="Student" text="Write the name as it is in the school register.">
            <div className="space-y-2">
              <Label htmlFor="classId" className="text-sm text-[#131f35]">Class and section</Label>
              <select id="classId" value={form.classId} onChange={(event) => changeClass({ classId: event.target.value })} className={SELECT}>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                <option value={NEW_CLASS}>New class or section</option>
              </select>
            </div>
            {form.classId === NEW_CLASS ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="grade" className="text-sm text-[#131f35]">Class</Label>
                  <select id="grade" value={form.grade} onChange={(event) => changeClass({ grade: event.target.value })} className={SELECT}>
                    {GRADES.map((grade) => <option key={grade}>{grade}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="section" className="text-sm text-[#131f35]">Section</Label>
                  <select id="section" value={form.section} onChange={(event) => changeClass({ section: event.target.value })} className={SELECT}>
                    {SECTIONS.map((section) => <option key={section}>{section}</option>)}
                  </select>
                </div>
              </div>
            ) : <div className="hidden md:block" />}
            {field("name", "Full name", null, { placeholder: "Sara Khan", maxLength: 60 })}
            {field("rollNo", "Roll number", "The next free number is filled in.", { inputMode: "numeric", maxLength: 3 })}
          </Section>

          <Section title="Parent" text="This is the person who gets the messages about the child.">
            {field("parentName", "Parent's name", null, { placeholder: "Imran Khan", maxLength: 60 })}
            {field("parentPhone", "WhatsApp number", phoneHint, { type: "tel", inputMode: "tel", placeholder: "0300 1234567", maxLength: 20 })}
            <div className="md:col-span-2">
              <p id="language-label" className="mb-2 text-sm font-medium text-[#131f35]">Language for messages and voice notes</p>
              <div role="group" aria-labelledby="language-label" className="flex rounded-[10px] bg-[#f1f3f6] p-1 md:max-w-[320px]">
                {(["ur", "en"] as const).map((language) => (
                  <button
                    key={language}
                    type="button"
                    aria-pressed={form.language === language}
                    onClick={() => setForm((current) => ({ ...current, language }))}
                    className={`h-10 flex-1 rounded-[8px] text-sm font-medium transition-colors ${form.language === language ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478] hover:text-[#131f35]"}`}
                  >
                    {language === "ur" ? "Urdu" : "English"}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <div className="fixed inset-x-0 bottom-0 z-20 grid gap-3 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:static md:flex md:justify-end md:border-0 md:p-0">
            <Button type="button" variant="outline" onClick={leave} className="hidden h-[46px] rounded-[10px] px-5 md:inline-flex">Cancel</Button>
            <Button type="button" variant="outline" onClick={() => save(true)} className="order-2 h-[48px] rounded-[10px] px-5 md:order-none md:h-[46px]">Save and add another</Button>
            <Button type="submit" className="h-[50px] rounded-[10px] px-6 md:h-[46px]">{isPending ? "Saving..." : "Save student"}</Button>
          </div>
        </fieldset>
      </form>
    </main>
  );
}
