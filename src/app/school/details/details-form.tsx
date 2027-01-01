"use client";

import { useState, type ComponentProps, type FormEvent } from "react";
import Link from "next/link";
import { Globe, Phone, School, Settings, Users } from "lucide-react";
import { Card } from "@/components/dashboard";
import { PageTitle } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { saveDetails } from "@/lib/school-actions";
import { MOST_MANAGERS, type Manager, type SchoolDetails } from "@/lib/school-details";
import { BOX, ErrorText, Field, TEXT_BUTTON } from "../form-parts";
import { useSave } from "../use-save";

type TextBox = Exclude<keyof SchoolDetails, "managers" | "isPublic" | "admissionsOpen" | "about">;

/** leaders: the principal, vice principal and heads of department, to fill in with one tap. */
export function DetailsForm({ saved, leaders }: { saved: SchoolDetails; leaders: Manager[] }) {
  const [form, setForm] = useState(saved);
  const [last, setLast] = useState(saved); // what is in the database
  const { error, isPending, save } = useSave();
  useWarnBeforeLeaving(form !== last && !isPending);
  const submit = (event: FormEvent) => { event.preventDefault(); save(() => saveDetails(form), "School profile saved", () => setLast(form)); };
  const missing = leaders.filter((l) => !form.managers.some((m) => m.name.trim() === l.name));
  const setManager = (at: number, part: Partial<Manager>) => setForm({ ...form, managers: form.managers.map((m, i) => (i === at ? { ...m, ...part } : m)) });
  const box = (key: TextBox, label: string, input: ComponentProps<"input"> = {}) => (
    <Field id={`school-${key}`} label={label}><Input id={`school-${key}`} dir="auto" autoComplete="off" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...input} className={BOX} /></Field>
  );

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <form onSubmit={submit} noValidate className="mx-auto max-w-[1100px]">
        <PageTitle icon={Settings} tone="blue">School profile</PageTitle>
        <p className="mb-6 mt-2 text-sm text-[#586478]">The name, address, phone and principal are at the top of every report card. Your school page can show everything here.</p>
        <fieldset disabled={isPending} className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
          <Card title="About the school" icon={School} tone="navy">
            <div className="space-y-4">
              {box("name", "School name", { maxLength: 100 })}
              {box("head", "Principal (optional)", { maxLength: 60 })}
              {box("timings", "School hours (optional)", { maxLength: 100, placeholder: "Monday to Friday, 8:00 to 1:30" })}
              <Field id="school-about" label="A few lines about the school (optional)"><Textarea id="school-about" dir="auto" maxLength={600} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} className="min-h-[120px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" /></Field>
            </div>
          </Card>
          <Card title="Contact" icon={Phone} tone="green">
            <div className="space-y-4">
              {box("phone", "School phone (optional)", { type: "tel", maxLength: 30 })}
              {box("otherPhone", "Second phone (optional)", { type: "tel", maxLength: 30 })}
              {box("email", "Email (optional)", { type: "email", maxLength: 254, placeholder: "office@school.edu.pk" })}
              {box("website", "Website (optional)", { inputMode: "url", maxLength: 200, placeholder: "www.school.edu.pk" })}
              {box("address", "Address (optional)", { maxLength: 200 })}
            </div>
          </Card>
          <Card title="People who manage the school" note="The owner, directors, principal and others" icon={Users} tone="amber">
            {form.managers.length === 0 ? <p className="text-sm text-[#586478]">Nobody yet.</p> : (
              <ul className="space-y-4">
                {form.managers.map((m, i) => (
                  <li key={i} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <Field id={`manager-name-${i}`} label="Name"><Input id={`manager-name-${i}`} dir="auto" autoComplete="off" maxLength={60} value={m.name} onChange={(e) => setManager(i, { name: e.target.value })} className={BOX} /></Field>
                    <Field id={`manager-role-${i}`} label="Position"><Input id={`manager-role-${i}`} dir="auto" autoComplete="off" maxLength={60} placeholder="Owner" value={m.role} onChange={(e) => setManager(i, { role: e.target.value })} className={BOX} /></Field>
                    <button type="button" aria-label={`Remove ${m.name || "this person"}`} onClick={() => setForm({ ...form, managers: form.managers.filter((_, at) => at !== i) })} className="h-[46px] justify-self-start text-sm font-medium text-[#b02a2d] hover:underline">Remove</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {form.managers.length < MOST_MANAGERS ? <button type="button" onClick={() => setForm({ ...form, managers: [...form.managers, { name: "", role: "" }] })} className={TEXT_BUTTON}>Add a person</button> : null}
              {missing.length > 0 && form.managers.length < MOST_MANAGERS ? <button type="button" onClick={() => setForm({ ...form, managers: [...form.managers, ...missing].slice(0, MOST_MANAGERS) })} className={TEXT_BUTTON}>Add the principal and heads from Staff</button> : null}
            </div>
          </Card>
          <Card title="Your school page" note="A page that anyone can open" icon={Globe} tone="blue">
            <label className="flex items-start gap-3 text-[15px] leading-6 text-[#131f35]">
              <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[#1957d2]" />
              <span>Show this profile to everyone<span className="mt-1 block text-sm text-[#586478]">It shows what you wrote on this page, and the next holidays, exams and events from the calendar. It never shows students, marks, fees or meetings.</span></span>
            </label>
            <label className="mt-4 flex items-start gap-3 text-[15px] leading-6 text-[#131f35]">
              <input type="checkbox" disabled={!form.isPublic} checked={form.isPublic && form.admissionsOpen} onChange={(e) => setForm({ ...form, admissionsOpen: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[#1957d2]" />
              <span>Take admission forms<span className="mt-1 block text-sm text-[#586478]">Parents can send a form from your school page. You read it under Admission forms and decide.</span></span>
            </label>
            {last.isPublic ? <Link href="/about" target="_blank" className="mt-4 inline-block text-[15px] font-medium text-[#1957d2] hover:underline">Open the school page</Link> : null}
          </Card>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save profile"}</Button>
      </form>
    </main>
  );
}
