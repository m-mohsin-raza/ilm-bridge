"use client";

import { useRef, useState, type ComponentProps, type FormEvent } from "react";
import { BOX, ErrorText, Field, Select } from "@/app/school/form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { admissionForm, EMPTY_ADMISSION, showGrade, type AdmissionForm } from "@/lib/admission";
import { sendAdmission } from "@/lib/admission-actions";
import { checkForm } from "@/lib/new-student";
import { GRADES } from "@/lib/school";
import { GENDERS, RELATIONS } from "@/lib/student-profile";

type Errors = Partial<Record<keyof AdmissionForm, string>>;
const CARD = "rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6";
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

export function AdmissionFormView({ phone }: { phone: string }) {
  const [form, setForm] = useState(EMPTY_ADMISSION);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [state, setState] = useState<"ready" | "sending" | "sent">("ready");
  const formRef = useRef<HTMLFormElement>(null);

  function change(box: keyof AdmissionForm, value: string) {
    setForm((now) => ({ ...now, [box]: value }));
    setErrors((now) => ({ ...now, [box]: undefined }));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    const checked = checkForm<unknown, AdmissionForm>(admissionForm, form);
    setErrors(checked.ok ? {} : checked.errors);
    setProblem(null);
    if (!checked.ok) return formRef.current?.querySelector<HTMLElement>(`#${Object.keys(checked.errors)[0]}`)?.focus();
    setState("sending");
    try {
      const result = await sendAdmission(form);
      if (result.ok) return setState("sent");
      setProblem(result.error);
    } catch {
      setProblem("The form was not sent. Check your internet and try again.");
    }
    setState("ready");
  }

  const wrong = (box: keyof AdmissionForm) => (errors[box] ? <p id={`${box}-error`} role="alert" className="text-sm text-[#b02a2d]">{errors[box]}</p> : null);
  const text = (box: keyof AdmissionForm, label: string, input: ComponentProps<"input"> = {}) => (
    <Field id={box} label={label}><Input id={box} dir="auto" value={form[box]} onChange={(e) => change(box, e.target.value)} aria-invalid={Boolean(errors[box])} {...input} className={BOX} />{wrong(box)}</Field>
  );
  const choice = (box: keyof AdmissionForm, label: string, options: [string, string][]) => (
    <Field id={box} label={label}><Select id={box} value={form[box]} onChange={(e) => change(box, e.target.value)} aria-invalid={Boolean(errors[box])}><option value="">Choose</option>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select>{wrong(box)}</Field>
  );

  if (state === "sent") {
    return (
      <section role="status" className="mt-6 rounded-[16px] bg-[#e1f7e7] p-6">
        <h2 className="text-[20px] font-semibold text-[#1b683e]">The school has your form</h2>
        <p className="mt-1 text-[15px] leading-7 text-[#131f35]">They will call {form.parentPhone} about {form.studentName.trim()}. {phone ? `You can also call the school: ${phone}.` : ""}</p>
        <Button type="button" variant="outline" onClick={() => { setForm({ ...EMPTY_ADMISSION, parentName: form.parentName, relation: form.relation, parentPhone: form.parentPhone, address: form.address }); setState("ready"); }} className="mt-4 h-[46px] rounded-[10px] px-5">Send a form for another child</Button>
      </section>
    );
  }
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-6">
      <fieldset disabled={state === "sending"} className="min-w-0 space-y-5">
        <section className={CARD}>
          <h2 className="text-lg font-semibold text-[#131f35]">Child</h2>
          <div className="mt-4 grid items-start gap-5 md:grid-cols-2">
            {text("studentName", "Full name", { maxLength: 60, autoComplete: "off" })}
            {choice("gender", "Girl or boy", GENDERS.map((g) => [g, capital(g)]))}
            {text("dateOfBirth", "Date of birth", { type: "date" })}
            {choice("classWanted", "Class you want", GRADES.map((g) => [g, showGrade(g)]))}
            {text("previousSchool", "School now or before (optional)", { maxLength: 100, autoComplete: "off" })}
          </div>
        </section>
        <section className={CARD}>
          <h2 className="text-lg font-semibold text-[#131f35]">Parent</h2>
          <div className="mt-4 grid items-start gap-5 md:grid-cols-2">
            {text("parentName", "Your name", { maxLength: 60, autoComplete: "name" })}
            {choice("relation", "You are the child's", RELATIONS.map((r) => [r, capital(r)]))}
            {text("parentPhone", "Mobile number with WhatsApp", { type: "tel", inputMode: "tel", maxLength: 20, placeholder: "0300 1234567", autoComplete: "tel" })}
            {text("address", "Address (optional)", { maxLength: 200, autoComplete: "street-address" })}
            <div className="md:col-span-2"><Field id="note" label="Anything the school should know (optional)"><Textarea id="note" dir="auto" maxLength={500} value={form.note} onChange={(e) => change("note", e.target.value)} className="min-h-[84px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" />{wrong("note")}</Field></div>
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={(e) => change("website", e.target.value)} /></label></div>
        </section>
      </fieldset>
      <ErrorText>{problem}</ErrorText>
      <Button type="submit" disabled={state === "sending"} className="mt-5 h-[46px] rounded-[10px] px-6">{state === "sending" ? "Sending..." : "Send to the school"}</Button>
      <p className="mt-3 text-sm text-[#586478]">Only the school office can read this form.</p>
    </form>
  );
}
