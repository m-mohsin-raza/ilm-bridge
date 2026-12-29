"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { IconTile } from "@/components/icon-tile";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/spinner";
import { runWeeklyCheck } from "@/lib/actions";
import { momentInPakistan } from "@/lib/messages";
import type { ClassPage, WeeklyCheck } from "@/lib/types";

const NOTE = {
  written: null,
  failed: "The message could not be written. Check again in a minute.",
  no_marks: "No marks yet, so there is no message. Please call the parent.",
};

function Found({ result: { students, aboutClass } }: { result: WeeklyCheck }) {
  const written = students.filter((s) => s.message === "written").length;
  return (
    <div role="status" className="mt-4 space-y-3 text-sm">
      {students.length === 0 && aboutClass.length === 0 ? <p className="text-[#131f35]">Nothing new. No repeated absences or falling marks since the last messages.</p> : null}
      {aboutClass.map((text) => <p key={text} className="rounded-[10px] bg-[#ffeed3] p-3 text-[#131f35]">{text}. Maybe teach this topic once more.</p>)}
      {students.length > 0 ? (
        <ul className="space-y-3">
          {students.map((student) => (
            <li key={student.id}>
              <Link href={`/teacher/students/${student.id}`} className="font-medium text-[#131f35] hover:underline">{student.name}</Link>
              {student.reasons.map((reason) => <p key={reason} className="text-[#586478]">{reason}</p>)}
              {NOTE[student.message] ? <p className="text-[#8d5406]">{NOTE[student.message]}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {written > 0 ? <Link href="/teacher/messages" className="inline-block font-medium text-[#1448b0] hover:underline">Review {written === 1 ? "the new message" : `the ${written} new messages`}</Link> : null}
    </div>
  );
}

export function WeeklyCheckPanel({ weeklyCheck: { last, isAutomatic } }: Pick<ClassPage, "weeklyCheck">) {
  const [state, setState] = useState<"ready" | "checking" | "failed">("ready");
  const [result, setResult] = useState<WeeklyCheck | null>(null);

  async function check() {
    setState("checking");
    setResult(null);
    try {
      setResult(await runWeeklyCheck());
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="rounded-[16px] border border-[#e2e6ee] bg-white p-5">
      <h2 className="flex items-center gap-3 font-semibold text-[#131f35]"><IconTile icon={Sparkles} tone="amber" />Weekly AI check</h2>
      <p className="mt-1 text-sm leading-6 text-[#586478]">
        {isAutomatic ? "Every Saturday it finds" : "Finds"} repeated absences and falling marks, and writes a message for you to check.
        {last ? ` Last check: ${momentInPakistan(last, "en").day}.` : ""}
      </p>
      {result ? <Found result={result} /> : null}
      {state === "failed" ? <p role="alert" className="mt-3 text-sm font-medium text-[#b02a2d]">Something went wrong. Check your internet and try again.</p> : null}
      {state === "checking" ? (
        <div role="status" className="mt-4 flex items-center gap-3 text-sm text-[#131f35]"><Spinner />Checking the class. This can take up to a minute.</div>
      ) : (
        <Button type="button" variant="outline" onClick={() => void check()} className="mt-4 h-[42px] rounded-[10px] px-5">Check now</Button>
      )}
    </section>
  );
}
