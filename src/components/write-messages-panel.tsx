"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/spinner";
import { writeMessages } from "@/lib/actions";
import type { Message } from "@/lib/types";

// writeMessages() takes up to 30 students. The rest stay in the panel for the next click.
const MOST_AT_ONCE = 30;

/** "5 students need help": the AI writes a draft for each of these students. */
export function WriteMessagesPanel({ studentIds, onWritten }: { studentIds: string[]; onWritten: (messages: Message[]) => void }) {
  const [state, setState] = useState<"ready" | "writing" | "failed">("ready");
  const count = studentIds.length;
  const now = studentIds.slice(0, MOST_AT_ONCE);

  async function write() {
    if (state === "writing") return;
    setState("writing");
    try {
      onWritten(await writeMessages(now));
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  if (state === "writing") {
    return (
      <section role="status" className="rounded-[16px] bg-[#e6efff] p-5">
        <Spinner />
        <p className="mt-3 font-semibold text-[#131f35]">Writing messages</p>
        <p className="mt-1 text-sm text-[#586478]">This can take up to a minute. Please keep this page open.</p>
      </section>
    );
  }

  return (
    <section className="rounded-[16px] bg-[#e6efff] p-5">
      <p className="font-semibold text-[#131f35]">{count === 1 ? "1 student needs help" : `${count} students need help`}</p>
      <p className="mt-1 text-sm leading-6 text-[#586478]">AI can write a message for each parent. You check them before sending.</p>
      {state === "failed" ? (
        <p role="alert" className="mt-3 text-sm font-medium text-[#b02a2d]">Something went wrong. Check your internet and try again.</p>
      ) : null}
      <Button type="button" onClick={() => void write()} className="mt-4 h-[46px] rounded-[10px] px-5">
        Write {now.length} {now.length === 1 ? "message" : "messages"}
      </Button>
    </section>
  );
}
