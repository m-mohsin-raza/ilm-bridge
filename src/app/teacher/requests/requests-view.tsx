"use client";

import { useRef, useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { BOX, ErrorText, Field, Select } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { PageTitle } from "@/components/icon-tile";
import { RequestStatusTag } from "@/components/request-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { askForStudent, takeBackRequest } from "@/lib/actions";
import { fullDate } from "@/lib/messages";
import { checkRequest, REASON_LABEL, REASONS, type Reason, type RequestErrors, type RequestForm, type StudentRequest } from "@/lib/student-request";

type TextBox = Exclude<keyof RequestForm, "classId" | "reason" | "gender" | "note">;
const empty = (classId: string): RequestForm => ({ classId, reason: "not_in_list", name: "", parentName: "", parentPhone: "", rollNo: "", admissionNo: "", gender: "", dateOfBirth: "", note: "" });

function OwnRequest({ request: r }: { request: StudentRequest }) {
  const { error, isPending, save } = useSave();
  return (
    <li className="py-4 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-[#131f35]">{r.name}</h3>
        <RequestStatusTag status={r.status} />
      </div>
      <p className="mt-0.5 text-sm text-[#586478]">{r.className}, sent on {fullDate(r.date)}</p>
      <p className="mt-1 text-sm text-[#131f35]">{REASON_LABEL[r.reason]}</p>
      {r.answer ? <p dir="auto" className="mt-2 rounded-[10px] bg-[#f7f9fd] px-3 py-2 text-sm text-[#131f35] [overflow-wrap:anywhere]">School: {r.answer}</p> : null}
      {r.status === "pending" ? <button type="button" disabled={isPending} onClick={() => save(() => takeBackRequest(r.id), "Request taken back")} className="mt-2 text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50">Take back</button> : null}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function RequestsView({ classId, classes, requests }: { classId: string; classes: { id: string; name: string }[]; requests: StudentRequest[] }) {
  const [form, setForm] = useState(() => empty(classId));
  const [errors, setErrors] = useState<RequestErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const isNew = form.reason === "not_in_list";
  const needsNote = form.reason === "other" || form.reason === "take_off";
  useWarnBeforeLeaving(Boolean(form.name.trim() || form.note.trim()) && !isPending);

  function change(box: keyof RequestForm, value: string) {
    setForm((current) => ({ ...current, [box]: value }));
    // Another reason needs other boxes, so the old messages no longer fit.
    setErrors((current) => (box === "reason" ? {} : { ...current, [box]: undefined }));
  }

  function show(found: RequestErrors) {
    setErrors(found);
    const [first] = Object.keys(found);
    if (first) setTimeout(() => formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus());
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFailed(null);
    const checked = checkRequest(form);
    if (!checked.ok) return show(checked.errors);
    startTransition(async () => {
      try {
        const result = await askForStudent(form);
        if (!result.ok) {
          setFailed(result.error ?? null);
          return show(result.errors);
        }
        toast.success("The school got your request");
        setForm(empty(form.classId));
        setErrors({});
      } catch {
        setFailed("The request was not sent. Check your internet and try again.");
      }
    });
  }

  const problem = (box: keyof RequestForm) => (errors[box] ? <p id={`${box}-error`} role="alert" className="text-sm text-[#b02a2d]">{errors[box]}</p> : null);
  const text = (box: TextBox, label: string, input: ComponentProps<"input"> = {}) => (
    <Field id={box} label={label}>
      <Input id={box} autoComplete="off" value={form[box]} onChange={(e) => change(box, e.target.value)} aria-invalid={Boolean(errors[box])} aria-describedby={errors[box] ? `${box}-error` : undefined} {...input} className={BOX} />
      {problem(box)}
    </Field>
  );

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1280px]">
        <PageTitle icon={UserPlus} tone="amber">Student requests</PageTitle>
        <p className="mb-6 mt-2 max-w-2xl text-sm leading-6 text-[#586478]">Only the school can change the class list. A new child first takes admission at the school office. If the admission is done but the name is missing, or anything else in the list is wrong, ask here.</p>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <form ref={formRef} onSubmit={submit} noValidate className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
            <h2 className="text-[17px] font-semibold text-[#131f35]">New request</h2>
            <fieldset disabled={isPending} className="mt-4 grid min-w-0 items-start gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="reason" label="What is the problem?">
                  <Select id="reason" value={form.reason} onChange={(e) => change("reason", e.target.value as Reason)}>{REASONS.map((r) => <option key={r} value={r}>{REASON_LABEL[r]}</option>)}</Select>
                </Field>
              </div>
              <Field id="classId" label="Class and section">
                <Select id="classId" value={form.classId} onChange={(e) => change("classId", e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              </Field>
              {text("name", "Student's full name", { maxLength: 60 })}
              {text("admissionNo", isNew ? "Admission number" : "Admission number (optional)", { maxLength: 30 })}
              {text("rollNo", "Roll number (optional)", { inputMode: "numeric", maxLength: 3 })}
              {text("parentName", isNew ? "Parent's name" : "Parent's name (optional)", { maxLength: 60 })}
              {text("parentPhone", isNew ? "Parent's WhatsApp number" : "Parent's WhatsApp number (optional)", { type: "tel", inputMode: "tel", placeholder: "0300 1234567", maxLength: 20 })}
              <Field id="gender" label="Girl or boy (optional)">
                <Select id="gender" value={form.gender} onChange={(e) => change("gender", e.target.value)}><option value="">Not given</option><option value="girl">Girl</option><option value="boy">Boy</option></Select>
              </Field>
              {text("dateOfBirth", "Date of birth (optional)", { type: "date" })}
              <div className="sm:col-span-2">
                <Field id="note" label={needsNote ? "What should the school do?" : "Note for the school (optional)"}>
                  <Textarea id="note" dir="auto" maxLength={300} value={form.note} onChange={(e) => change("note", e.target.value)} aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? "note-error" : undefined} className="min-h-[90px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" />
                  {problem("note")}
                </Field>
              </div>
            </fieldset>
            <ErrorText>{failed}</ErrorText>
            <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Sending..." : "Send to the school"}</Button>
          </form>
          <section className="rounded-[16px] border border-[#e2e6ee] bg-white p-5 md:p-6">
            <h2 className="text-[17px] font-semibold text-[#131f35]">My requests</h2>
            {requests.length === 0 ? <p className="mt-2 text-sm text-[#586478]">You have not asked for anything yet.</p> : <ul className="divide-y divide-[#e2e6ee]">{requests.map((r) => <OwnRequest key={r.id} request={r} />)}</ul>}
          </section>
        </div>
      </div>
    </main>
  );
}
