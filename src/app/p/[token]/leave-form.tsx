"use client";

import { useState, type FormEvent } from "react";
import { LEAVE_ERRORS, type LeaveError } from "@/lib/leave";
import { askForLeave } from "@/lib/parent-actions";
import type { Lang } from "@/lib/types";

const TEXT = {
  en: { open: "Ask for leave", from: "First day", to: "Last day (empty for one day)", reason: "Reason", send: "Send to the teacher", sending: "Sending...", sent: "Sent. The teacher's answer will appear here.", cancel: "Cancel", failed: "It was not sent. Please try again." },
  ur: { open: "چھٹی کی درخواست دیں", from: "پہلا دن", to: "آخری دن (ایک دن کے لیے خالی چھوڑیں)", reason: "وجہ", send: "ٹیچر کو بھیجیں", sending: "بھیجا جا رہا ہے...", sent: "درخواست چلی گئی۔ ٹیچر کا جواب یہاں آئے گا۔", cancel: "رہنے دیں", failed: "درخواست نہیں گئی۔ دوبارہ کوشش کریں۔" },
};
const BOX = "mt-1 block min-h-[46px] w-full rounded-[10px] border border-[#8e9ab0] bg-white px-3 text-[16px]";

/** preview: the teacher or the school is only looking. */
export function LeaveRequestForm({ token, today, language, preview }: { token: string; today: string; language: Lang; preview: boolean }) {
  const empty = { from: today, to: "", reason: "" };
  const [form, setForm] = useState(empty);
  const [isOpen, setIsOpen] = useState(false);
  const [state, setState] = useState<"ready" | "sending" | "sent" | "failed" | LeaveError>("ready");
  const text = TEXT[language];
  const problem = state === "failed" ? text.failed : state in LEAVE_ERRORS ? LEAVE_ERRORS[state as LeaveError][language] : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    try {
      const wrong = await askForLeave(token, form);
      setState(wrong ?? "sent");
      if (!wrong) { setForm(empty); setIsOpen(false); }
    } catch {
      setState("failed");
    }
  }

  if (!isOpen) {
    return (
      <div className="mt-3">
        <button type="button" disabled={preview} onClick={() => { setState("ready"); setIsOpen(true); }} className="min-h-[46px] w-full rounded-[10px] border border-[#8e9ab0] px-4 text-[15px] font-medium disabled:opacity-60">{text.open}</button>
        <p role="status" className="mt-1 text-[14px] text-[#1b683e]">{state === "sent" ? text.sent : ""}</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3 text-[15px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">{text.from}<input id="leave-from" type="date" min={today} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} className={BOX} /></label>
        <label className="block">{text.to}<input id="leave-to" type="date" min={form.from || today} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} className={BOX} /></label>
      </div>
      <label className="block">{text.reason}<textarea id="leave-reason" dir="auto" rows={2} maxLength={300} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={`${BOX} py-2`} /></label>
      {problem ? <p role="alert" className="text-[#b02a2d]">{problem}</p> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={state === "sending"} className="min-h-[46px] flex-1 rounded-[10px] bg-[#0c2d6f] px-4 font-medium text-white disabled:opacity-60">{state === "sending" ? text.sending : text.send}</button>
        <button type="button" disabled={state === "sending"} onClick={() => setIsOpen(false)} className="min-h-[46px] rounded-[10px] border border-[#8e9ab0] px-4 font-medium">{text.cancel}</button>
      </div>
    </form>
  );
}
