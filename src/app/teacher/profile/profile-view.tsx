"use client";

import { useState, type ComponentProps, type FormEvent } from "react";
import { BookOpen, Briefcase, Phone, UserRound } from "lucide-react";
import { BOX, ErrorText, Field } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { ChangePassword } from "@/components/change-password";
import { Card } from "@/components/dashboard";
import { PageTitle } from "@/components/icon-tile";
import { PhotoPicker } from "@/components/photo-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeOwnPhoto, saveProfile } from "@/lib/actions";
import type { Teacher } from "@/lib/auth";
import { fullDate } from "@/lib/messages";
import type { OwnForm } from "@/lib/school";
import type { OwnProfile } from "@/lib/staff-profile-data";

export function ProfileView({ teacher, profile }: { teacher: Teacher; profile: OwnProfile }) {
  const [form, setForm] = useState(profile.form);
  const { error, isPending, save } = useSave();
  const submit = (event: FormEvent) => { event.preventDefault(); save(() => saveProfile(form), "Your details are saved"); };
  const facts = [
    ["Position", teacher.title],
    ["Email for login", profile.email],
    ["Responsibilities", profile.responsibilities],
    ["Qualification", profile.qualification],
    ["Experience", profile.experience && `${profile.experience} ${profile.experience === "1" ? "year" : "years"}`],
    ["Joined on", profile.joiningDate && fullDate(profile.joiningDate)],
  ].filter(([, value]) => value);
  const box = (key: keyof OwnForm, label: string, input: ComponentProps<"input"> = {}) => (
    <Field id={key} label={label}><Input id={key} autoComplete="off" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...input} className={BOX} /></Field>
  );

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1100px] space-y-5">
        <PageTitle icon={UserRound} tone="blue">My profile</PageTitle>
        <section className="flex flex-wrap items-center justify-between gap-5 rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
          <PhotoPicker name={teacher.name} photo={teacher.photo} save={changeOwnPhoto} />
          <div className="sm:text-right">
            <h2 className="text-[22px] font-bold text-[#0c2d6f]">{teacher.name}</h2>
            <p className="mt-0.5 text-[15px] text-[#586478]">{teacher.title}</p>
          </div>
        </section>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="space-y-5">
          <Card title="My contact details" note="You can change these yourself" icon={Phone} tone="green">
            <form onSubmit={submit} noValidate>
              <fieldset disabled={isPending} className="grid gap-4 sm:grid-cols-2">
                {box("phone", "WhatsApp number", { type: "tel", placeholder: "0300 1234567", maxLength: 20 })}
                {box("emergencyPhone", "Emergency number (optional)", { type: "tel", placeholder: "0300 7654321", maxLength: 20 })}
                {box("dateOfBirth", "Date of birth (optional)", { type: "date" })}
                {box("address", "Address (optional)", { maxLength: 200 })}
              </fieldset>
              <ErrorText>{error}</ErrorText>
              <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Save my details"}</Button>
            </form>
          </Card>
          <ChangePassword email={profile.email} />
          </div>
          <div className="space-y-5">
            <Card title="My work" note="Only the school can change these" icon={Briefcase} tone="amber">
              <dl className="space-y-3 text-[15px]">
                {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-[#586478]">{label}</dt><dd className="text-[#131f35] [overflow-wrap:anywhere]">{value}</dd></div>)}
              </dl>
            </Card>
            <Card title="My classes" icon={BookOpen} tone="blue">
              <ul className="divide-y divide-[#e2e6ee]">
                {teacher.classes.map((c) => (
                  <li key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                    <span className="block font-medium text-[#131f35]">{c.name}{c.isClassTeacher ? <span className="ml-2 rounded-full bg-[#e1f7e7] px-2.5 py-1 text-xs font-medium text-[#1b683e]">Class teacher</span> : null}</span>
                    <span className="mt-0.5 block text-sm text-[#586478]">{c.subjects.length > 0 ? c.subjects.join(", ") : "No subject"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
