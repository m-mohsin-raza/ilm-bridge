"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { approveMessages } from "@/lib/actions";
import type { Message } from "@/lib/types";

const MOST_AT_ONCE = 30;
const button = "h-[46px] rounded-[10px] px-5";

/** Not sent yet: no alert and not opened in WhatsApp. */
export const canSend = (m: Message) => Boolean(m.phone) && (m.status === "draft" || (m.status === "approved" && !m.alerted));

/**
 * Approve many messages with one tap, then open WhatsApp for one parent after another.
 * Parents with phone alerts are done at once. WhatsApp itself has no free way to send to many people, so the teacher still taps send in each chat.
 */
export function SendMany({ messages, onApproved, onOpened, onClose }: {
  messages: Message[];
  onApproved: (messages: Message[]) => void;
  onOpened: (message: Message) => void;
  onClose: () => void;
}) {
  // Kept from the start, so the list does not change while the teacher is reading it.
  const [ids] = useState(() => messages.filter(canSend).slice(0, MOST_AT_ONCE).map((m) => m.id));
  const [chosen, setChosen] = useState<string[]>(ids);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [step, setStep] = useState<"read" | "approving" | "failed" | "send">("read");
  const items = ids.flatMap((id) => messages.find((m) => m.id === id) ?? []);
  const queue = items.filter((m) => chosen.includes(m.id));

  async function approveAll() {
    setStep("approving");
    try {
      const drafts = queue.filter((m) => m.status === "draft").map((m) => m.id);
      if (drafts.length > 0) onApproved(await approveMessages(drafts));
      setStep("send");
    } catch {
      setStep("failed");
    }
  }

  if (step === "send") {
    const alerted = queue.filter((m) => m.alerted).length;
    const alertNote = alerted > 0 ? `${alerted} ${alerted === 1 ? "parent" : "parents"} got an alert on their phone. ` : "";
    const next = queue.find((m) => m.status === "approved" && !m.alerted && m.waLink && !skipped.includes(m.id));
    const opened = queue.filter((m) => m.status === "sent").length;
    if (!next) {
      return (
        <section className="max-w-[620px]">
          <h1 className="text-[26px] font-bold text-[#131f35]">Finished</h1>
          <p role="status" className="mt-2 text-[15px] text-[#586478]">{alertNote}WhatsApp was opened for {opened} {opened === 1 ? "parent" : "parents"}.{alerted + opened < queue.length ? " The others stay in your list." : ""}</p>
          <Button type="button" onClick={onClose} className={`mt-5 ${button}`}>Back to messages</Button>
        </section>
      );
    }
    return (
      <section className="max-w-[620px]">
        <p role="status" className="text-sm text-[#586478]">{alertNote}WhatsApp {opened + skipped.length + 1} of {queue.length - alerted}</p>
        <h1 className="mt-1 text-[26px] font-bold text-[#131f35]">Send to {next.parentName || `${next.studentName}'s parent`}</h1>
        <p className="mt-1 text-[15px] text-[#586478]">Parent of {next.studentName}, {next.phone}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {/* A button and not a link: the next parent is shown right after the tap, and a link could then open the wrong chat. */}
          <Button type="button" onClick={() => { window.open(next.waLink!, "_blank", "noopener"); onOpened(next); }} className={button}>Open WhatsApp</Button>
          <Button type="button" variant="outline" onClick={() => setSkipped([...skipped, next.id])} className={button}>Skip</Button>
          <Button type="button" variant="outline" onClick={onClose} className={button}>Stop</Button>
        </div>
        <p className="mt-4 text-sm text-[#586478]">Tap send in WhatsApp, then come back here. The next parent will be ready.</p>
      </section>
    );
  }

  return (
    <section className="max-w-[760px]">
      <h1 className="text-[26px] font-bold text-[#131f35]">Read, then approve together</h1>
      <p className="mt-1 text-[15px] text-[#586478]">Untick a message if you do not want to send it now.</p>
      <ul className="mt-5 space-y-3">
        {items.map((m) => (
          <li key={m.id}>
            <label className="flex cursor-pointer gap-3 rounded-[12px] border border-[#e2e6ee] p-4">
              <input type="checkbox" disabled={step === "approving"} checked={chosen.includes(m.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, m.id] : chosen.filter((id) => id !== m.id))} className="mt-1 size-5 shrink-0 accent-[#1957d2]" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-[#131f35]">{m.studentName}</span>
                <span className="block text-sm text-[#586478]">{m.reason}{m.status === "approved" ? ". Already approved" : ""}</span>
                <span dir={m.language === "ur" ? "rtl" : "ltr"} lang={m.language} className={`mt-2 block whitespace-pre-line text-[#131f35] ${m.language === "ur" ? "text-right font-urdu leading-[2.2]" : "leading-7"}`}>{[m.summary, m.tip].filter(Boolean).join("\n")}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {step === "failed" ? <p role="alert" className="mt-4 text-[15px] text-[#b02a2d]">Something went wrong. Check your internet and try again.</p> : null}
      <div className="sticky bottom-0 mt-4 flex flex-wrap gap-3 border-t border-[#e2e6ee] bg-white py-3">
        <Button type="button" disabled={queue.length === 0 || step === "approving"} onClick={() => void approveAll()} className={button}>{step === "approving" ? "Approving..." : `Approve and send ${queue.length}`}</Button>
        <Button type="button" variant="outline" disabled={step === "approving"} onClick={onClose} className={button}>Cancel</Button>
      </div>
    </section>
  );
}
