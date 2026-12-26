"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SchoolDetails } from "@/lib/report-data";
import { saveDetails } from "@/lib/school-actions";
import { BOX, ErrorText, Field } from "../form-parts";
import { useSave } from "../use-save";

const BOXES: [keyof SchoolDetails, string, number][] = [["name", "School name", 100], ["head", "Principal (optional)", 60], ["phone", "School phone (optional)", 30], ["address", "Address (optional)", 200]];

export function DetailsForm({ saved }: { saved: SchoolDetails }) {
  const [form, setForm] = useState(saved);
  const { error, isPending, save } = useSave();
  const submit = (event: FormEvent) => { event.preventDefault(); save(() => saveDetails(form), "School details saved"); };
  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8">
      <h1 className="text-[28px] font-bold leading-tight text-[#0c2d6f] md:text-[32px]">School details</h1>
      <p className="mt-2 text-sm text-[#586478]">These appear at the top of every report card.</p>
      <form onSubmit={submit} noValidate className="mt-6 rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
        <fieldset disabled={isPending} className="grid gap-5 md:grid-cols-2">
          {BOXES.map(([key, label, max]) => (
            <Field key={key} id={`school-${key}`} label={label}><Input id={`school-${key}`} dir="auto" autoComplete="off" maxLength={max} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={BOX} /></Field>
          ))}
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save details"}</Button>
      </form>
    </main>
  );
}
