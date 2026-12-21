"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorCard } from "@/components/error-card";
import { writeMessages } from "@/lib/actions";
import type { Message } from "@/lib/types";

export function WritingMessagesCard({ total }: { total: number }) {
  return (
    <section className="w-full rounded-[14px] border border-[#e2e6ee] bg-white p-6 text-center sm:p-8">
      <span aria-hidden="true" className="mx-auto block size-5 animate-spin rounded-full border-2 border-[#c4d8fd] border-t-[#1957d2]" />
      <h2 className="mt-4 text-lg font-bold text-[#131f35]">Writing messages</h2>
      <p className="mt-2 text-sm text-[#768092]">0 of {total} done. You can start checking the first ones.</p>
    </section>
  );
}

export function WriteMessagesAction({
  studentIds,
  label,
  onComplete,
  forceWriting = false,
  className,
}: {
  studentIds: string[];
  label: string;
  onComplete: (messages: Message[]) => void;
  forceWriting?: boolean;
  className?: string;
}) {
  const [writing, setWriting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run() {
    if (writing) return;
    setWriting(true);
    setFailed(false);
    try {
      const messages = await writeMessages(studentIds);
      setWriting(false);
      onComplete(messages);
    } catch {
      setWriting(false);
      setFailed(true);
    }
  }

  if (forceWriting || writing) return <WritingMessagesCard total={studentIds.length} />;
  if (failed) return <ErrorCard onRetry={() => void run()} />;

  return <Button type="button" onClick={() => void run()} className={className}>{label}</Button>;
}
