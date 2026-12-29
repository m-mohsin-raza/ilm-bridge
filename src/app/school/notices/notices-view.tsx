"use client";

import { PageTitle } from "@/components/icon-tile";
import { Megaphone } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { shortDate } from "@/lib/messages";
import { addSchoolNotice, deleteSchoolNotice } from "@/lib/school-actions";
import { NOTICE_LABEL, type NoticeForm, type SchoolNotice } from "@/lib/share";
import { BOX, ErrorText, Field, Select } from "../form-parts";
import { useSave } from "../use-save";

const KINDS = ["notice", "test"] as const; // a holiday goes in the academic calendar
const EMPTY: NoticeForm = { kind: "notice", body: "", dueDate: "" };

export function NoticesView({ notices, classes }: { notices: SchoolNotice[]; classes: { id: string; name: string }[] }) {
  const [form, setForm] = useState(EMPTY);
  const [chosen, setChosen] = useState<string[] | null>(null); // null: every class
  const { error, isPending, save } = useSave();
  const list = (names: string[]) => (names.length === classes.length ? "All classes" : names.join(", "));

  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addSchoolNotice(form, chosen ?? classes.map((c) => c.id)), "Parents and teachers can see the notice now", ({ alerted }) => {
      setForm(EMPTY);
      if (alerted > 0) toast(`${alerted} ${alerted === 1 ? "parent" : "parents"} got a phone alert`);
    });
  }

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <PageTitle icon={Megaphone} tone="red">Notices</PageTitle>
      <p className="mb-6 mt-2 max-w-2xl text-sm leading-6 text-[#586478]">Every parent and class teacher of the classes you choose sees the notice. For a holiday or exams of the whole school, use the <Link href="/school/calendar" className="font-medium text-[#1957d2] hover:underline">academic calendar</Link>: parents see it from there too.</p>
      {classes.length === 0 ? <p className="text-[15px] text-[#586478]">Add a class first, on the Classes page.</p> : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <form onSubmit={submit} noValidate className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
            <fieldset disabled={isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Field id="notice-kind" label="Type">
                <Select id="notice-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as NoticeForm["kind"] })}>{KINDS.map((k) => <option key={k} value={k}>{NOTICE_LABEL[k]}</option>)}</Select>
              </Field>
              <Field id="notice-date" label="Date (you can leave it empty)">
                <Input id="notice-date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={BOX} />
              </Field>
              <div className="sm:col-span-2">
                <Field id="notice-body" label="Notice">
                  <Textarea id="notice-body" dir="auto" maxLength={500} placeholder="Please send a water bottle with your child every day." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="min-h-[110px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" />
                </Field>
              </div>
              <Field id="notice-for" label="For">
                <Select id="notice-for" value={chosen ? "some" : "all"} onChange={(e) => setChosen(e.target.value === "all" ? null : [])}><option value="all">All classes</option><option value="some">Only some classes</option></Select>
              </Field>
              {chosen ? (
                <div className="flex flex-wrap gap-x-5 gap-y-2 sm:col-span-2">
                  {classes.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-[15px] text-[#131f35]"><input type="checkbox" checked={chosen.includes(c.id)} onChange={() => setChosen(chosen.includes(c.id) ? chosen.filter((id) => id !== c.id) : [...chosen, c.id])} className="size-4 accent-[#1957d2]" />{c.name}</label>
                  ))}
                </div>
              ) : null}
            </fieldset>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Send notice"}</Button>
          </form>
          <section className="rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
            <h2 className="text-[19px] font-semibold text-[#131f35]">Sent notices</h2>
            {notices.length === 0 ? <p className="mt-2 text-sm text-[#586478]">No notices yet.</p> : (
              <ul className="mt-2 divide-y divide-[#e2e6ee]">
                {notices.map((n) => (
                  <li key={n.batch} className="py-4">
                    <p className="text-sm text-[#586478]">{NOTICE_LABEL[n.kind]}, {n.dueDate ? `for ${shortDate(n.dueDate)}` : shortDate(n.date)}. {list(n.classes)}</p>
                    <p dir="auto" className="mt-1 whitespace-pre-line text-[15px] text-[#131f35] [overflow-wrap:anywhere]">{n.body}</p>
                    <button type="button" disabled={isPending} onClick={() => { if (window.confirm("Delete this notice for every class?")) save(() => deleteSchoolNotice(n.batch), "Notice deleted"); }} className="mt-2 text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Delete</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
