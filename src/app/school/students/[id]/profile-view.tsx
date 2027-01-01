"use client";

import { PageTitle } from "@/components/icon-tile";
import { GraduationCap } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NewParentLink } from "@/components/new-parent-link";
import { PhotoPicker } from "@/components/photo-picker";
import { StudentResults } from "@/components/student-results";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeStudentPhoto, changeStudentStatus, deleteStudentForever, resetStudentLink } from "@/lib/school-actions";
import { STATUS_LABEL, type StudentProfile, type StudentStatus } from "@/lib/student-profile";
import type { StudentPage } from "@/lib/types";
import { BOX, BUTTON_LINK, ErrorText, Field, TEXT_BUTTON } from "../../form-parts";
import { useSave } from "../../use-save";
import { StudentStatusTag } from "../student-status-tag";

const showDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

const capital = (word: string) => word && word[0].toUpperCase() + word.slice(1);

type Asking = "struck_off" | "left" | "delete";
const QUESTION: Record<Asking, { title: (name: string) => string; text: string; button: string }> = {
  struck_off: {
    title: (name) => `Strike off ${name}?`,
    text: "Teachers will no longer see this student, no messages can be sent, and the parent's link stops working. All records stay, and you can bring the student back.",
    button: "Strike off",
  },
  left: {
    title: (name) => `Has ${name} left the school?`,
    text: "Teachers will no longer see this student, no messages can be sent, and the parent's link stops working. All records stay, and you can bring the student back.",
    button: "Yes, left school",
  },
  delete: {
    title: (name) => `Delete ${name} forever?`,
    text: "This deletes all marks, attendance and messages of this student. It cannot be undone. If the student only left, use \"Struck off\" or \"Left school\" instead.",
    button: "Delete forever",
  },
};

export function ProfileView({ profile, page, photo }: { profile: StudentProfile; page: StudentPage; photo: string | null }) {
  const router = useRouter();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [note, setNote] = useState("");
  const { error, setError, isPending, save } = useSave();
  const { form, status } = profile;

  const facts: [string, string][] = [
    ["Class", `${profile.className}, roll ${form.rollNo}`],
    ["Girl or boy", capital(form.gender)],
    [form.relation ? `Parent (${form.relation})` : "Parent", form.parentName],
    ["WhatsApp", form.parentPhone],
    ["Second number", form.otherPhone],
    ["Language", form.language === "ur" ? "Urdu" : "English"],
    ["Admission number", form.admissionNo],
    ["Admission date", form.admissionDate && showDay(form.admissionDate)],
    ["Date of birth", form.dateOfBirth && showDay(form.dateOfBirth)],
    ["Previous school", form.previousSchool],
    ["Blood group", form.bloodGroup],
    ["Health note", form.medicalNote],
    ["Address", form.address],
  ];

  function ask(next: Asking | null) {
    setError(null);
    setNote("");
    setAsking(next);
  }

  function setStatus(next: StudentStatus) {
    save(() => changeStudentStatus(profile.id, next, note), next === "active" ? `${form.name} is back in ${profile.className}` : `${form.name}: ${STATUS_LABEL[next].toLowerCase()}`, () => setAsking(null));
  }

  function confirm() {
    if (asking === "delete") save(() => deleteStudentForever(profile.id), `${form.name} was deleted`, () => router.replace("/school/students"));
    else if (asking) setStatus(asking);
  }

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <Link href="/school/students" className="text-[15px] font-medium text-[#1957d2] hover:underline">All students</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <PageTitle icon={GraduationCap} tone="navy">{form.name}</PageTitle>
          <StudentStatusTag status={status} />
        </div>
        <div className="flex flex-wrap items-center gap-5">
          {status === "active" ? null : <Link href={`/school/students/${profile.id}/certificate`} className={TEXT_BUTTON}>Leaving certificate</Link>}
          <Link href={`/school/students/${profile.id}/report`} className={TEXT_BUTTON}>Report card</Link>
          <Link href={`/school/students/${profile.id}/edit`} className={BUTTON_LINK}>Edit details</Link>
        </div>
      </div>

      {status !== "active" ? (
        <section className="mb-6 rounded-[16px] bg-[#ffeed3] p-5">
          <p className="font-semibold text-[#131f35]">{STATUS_LABEL[status]}{profile.statusDate ? ` on ${showDay(profile.statusDate)}` : ""}</p>
          {profile.statusNote ? <p className="mt-1 text-sm text-[#586478]">Reason: {profile.statusNote}</p> : null}
          <Button type="button" disabled={isPending} onClick={() => setStatus("active")} className="mt-4 h-[42px] rounded-[10px] px-5">Bring back to {profile.className}</Button>
        </section>
      ) : null}

      <div className="mb-6"><PhotoPicker name={form.name} photo={photo} save={(input) => changeStudentPhoto(profile.id, input)} /></div>

      <dl className="mb-8 grid grid-cols-2 gap-x-6 gap-y-5 rounded-[16px] border border-[#e2e6ee] p-5 md:grid-cols-4 md:p-6">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-[#586478]">{label}</dt>
            <dd className="mt-1 break-words text-[15px] text-[#131f35]">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <StudentResults student={page} />

      <section className="mt-10 border-t border-[#e2e6ee] pt-6">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {status === "active" ? (
            <>
              <a href={`/p/${profile.parentToken}`} target="_blank" rel="noreferrer" className={TEXT_BUTTON}>See the parent page</a>
              <NewParentLink reset={() => resetStudentLink(profile.id)} />
              <button type="button" disabled={isPending} onClick={() => ask("struck_off")} className={TEXT_BUTTON}>Struck off</button>
              <button type="button" disabled={isPending} onClick={() => ask("left")} className={TEXT_BUTTON}>Left school</button>
            </>
          ) : null}
          <button type="button" disabled={isPending} onClick={() => ask("delete")} className="text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete student</button>
        </div>
        {asking ? (
          <div role="group" aria-labelledby="question" className="mt-5 max-w-[600px] rounded-[16px] border border-[#e2e6ee] bg-[#f7f9fd] p-5">
            <h2 id="question" className="text-lg font-semibold text-[#131f35]">{QUESTION[asking].title(form.name)}</h2>
            <p className="mt-1 text-[15px] leading-6 text-[#586478]">{QUESTION[asking].text}</p>
            {asking !== "delete" ? (
              <div className="mt-4">
                <Field id="note" label="Reason (you can leave it empty)">
                  <Input id="note" maxLength={200} placeholder={asking === "left" ? "Moved to another city" : "Absent for a long time"} value={note} onChange={(e) => setNote(e.target.value)} className={BOX} />
                </Field>
              </div>
            ) : null}
            <div className="mt-4 flex gap-3">
              <Button type="button" disabled={isPending} onClick={confirm} className="h-[42px] rounded-[10px] bg-[#b02a2d] px-5 hover:bg-[#8f2124]">{isPending ? "Saving..." : QUESTION[asking].button}</Button>
              <Button type="button" variant="outline" disabled={isPending} onClick={() => ask(null)} className="h-[42px] rounded-[10px] px-5">Cancel</Button>
            </div>
          </div>
        ) : null}
        <ErrorText>{error}</ErrorText>
      </section>
    </main>
  );
}
