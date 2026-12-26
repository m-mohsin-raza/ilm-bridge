"use client";

import { useState } from "react";
import { replyToMessage } from "@/lib/parent-actions";
import type { Lang, Reply } from "@/lib/types";

const TEXT = {
  en: { understood: "I understand", talk: "I want to talk to the teacher", saved: "The teacher can see your answer", failed: "It was not sent. Please try again." },
  ur: { understood: "سمجھ آ گئی", talk: "ٹیچر سے بات کرنی ہے", saved: "آپ کا جواب ٹیچر تک پہنچ گیا", failed: "جواب نہیں گیا۔ دوبارہ کوشش کریں۔" },
};

/** Two buttons under a message, so a parent can answer without typing. preview: the teacher is only looking. */
export function ReplyButtons({ token, messageId, saved, language, preview, onNavy = false }: { token: string; messageId: string; saved: Reply | null; language: Lang; preview: boolean; onNavy?: boolean }) {
  const [reply, setReply] = useState(saved === "talked" ? "talk" : saved);
  const [state, setState] = useState<"ready" | "saving" | "failed">("ready");
  const text = TEXT[language];

  async function send(next: "understood" | "talk") {
    if (state === "saving" || next === reply) return;
    setState("saving");
    try {
      if (!(await replyToMessage(token, messageId, next))) return setState("failed");
      setReply(next);
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  const chosen = onNavy ? "border-white bg-white text-[#0c2d6f]" : "border-[#0c2d6f] bg-[#0c2d6f] text-white";
  const open = onNavy ? "border-[#8fa9da] text-white" : "border-[#c98a8c] text-[#131f35]";
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {(["understood", "talk"] as const).map((choice) => (
          <button key={choice} type="button" aria-pressed={reply === choice} disabled={preview || state === "saving"} onClick={() => void send(choice)} className={`min-h-[46px] flex-1 whitespace-nowrap rounded-[10px] border px-4 text-[15px] font-medium disabled:opacity-60 ${reply === choice ? chosen : open}`}>
            {text[choice]}
          </button>
        ))}
      </div>
      <p role="status" className="mt-1 text-[14px]">{state === "failed" ? text.failed : reply ? text.saved : ""}</p>
    </div>
  );
}
