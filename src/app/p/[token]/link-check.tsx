"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { openParentLink } from "@/lib/parent-actions";

export type LinkProblem = "none" | "expired" | "locked";

// Before the phone is checked we do not know who is reading, so every text is in both languages.
const PROBLEM: Record<LinkProblem, { title: string; en: string; ur: string }> = {
  none: { title: "This link does not work", en: "Please ask the class teacher for a new link.", ur: "یہ لنک کام نہیں کر رہا۔ ٹیچر سے نیا لنک مانگیں۔" },
  expired: { title: "This link has expired", en: "Please contact the class teacher. The next message will open it again.", ur: "اس لنک کا وقت ختم ہو گیا ہے۔ ٹیچر سے رابطہ کریں۔" },
  locked: { title: "This link is locked", en: "Wrong digits were typed 5 times. Please ask the class teacher for a new link.", ur: "پانچ بار غلط نمبر لکھا گیا، اس لیے لنک بند ہو گیا ہے۔ ٹیچر سے نیا لنک مانگیں۔" },
};

function Box({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5 py-8">
      <section className="w-full max-w-[440px] rounded-[16px] border border-[#e2e6ee] bg-white p-6">{children}</section>
    </main>
  );
}

const Urdu = ({ children }: { children: React.ReactNode }) => <p dir="rtl" lang="ur" className="mt-2 text-right font-urdu leading-[2.2] text-[#586478]">{children}</p>;

export function LinkProblemView({ problem }: { problem: LinkProblem }) {
  const { title, en, ur } = PROBLEM[problem];
  return (
    <Box>
      <h1 className="text-lg font-bold text-[#131f35]">{title}</h1>
      <p className="mt-2 text-sm text-[#586478]">{en}</p>
      <Urdu>{ur}</Urdu>
    </Box>
  );
}

/** Asked once on every new phone. */
export function LinkCheck({ token }: { token: string }) {
  const router = useRouter();
  const [digits, setDigits] = useState("");
  const [state, setState] = useState<"ready" | "checking" | "wrong" | "failed" | LinkProblem>("ready");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state === "checking" || digits.length !== 4) return;
    setState("checking");
    try {
      const result = await openParentLink(token, digits);
      if (result === "open") return router.refresh(); // the page comes in place of this form
      setDigits("");
      setState(result);
    } catch {
      setState("failed");
    }
  }

  if (state === "none" || state === "expired" || state === "locked") return <LinkProblemView problem={state} />;
  return (
    <Box>
      <h1 className="text-xl font-bold text-[#131f35]">Is this your child&apos;s page?</h1>
      <p className="mt-2 text-[15px] leading-6 text-[#586478]">Type the last 4 digits of your WhatsApp number that the school has. We ask only once on this phone.</p>
      <Urdu>اپنے واٹس ایپ نمبر کے آخری 4 ہندسے لکھیں، وہی نمبر جو اسکول کے پاس ہے۔ اس فون پر یہ صرف ایک بار پوچھا جائے گا۔</Urdu>
      <form onSubmit={submit} className="mt-4">
        <Input
          aria-label="Last 4 digits of your number"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={digits}
          onChange={(event) => setDigits(event.target.value.replace(/\D/g, ""))}
          aria-invalid={state === "wrong"}
          className="h-[56px] rounded-[10px] text-center text-2xl tracking-[0.5em] md:text-2xl"
        />
        {state === "wrong" ? <div role="alert"><p className="mt-3 text-sm text-[#b02a2d]">These digits are not right. Please check and try again.</p><p dir="rtl" lang="ur" className="text-right font-urdu leading-[2.2] text-[#b02a2d]">یہ ہندسے درست نہیں۔ دوبارہ لکھیں۔</p></div> : null}
        {state === "failed" ? <p role="alert" className="mt-3 text-sm text-[#b02a2d]">Something went wrong. Check your internet and try again.</p> : null}
        <Button type="submit" disabled={state === "checking" || digits.length !== 4} className="mt-4 h-[52px] w-full rounded-[10px] text-base">
          {state === "checking" ? "Checking..." : <>Open <span lang="ur" className="font-urdu">کھولیں</span></>}
        </Button>
      </form>
    </Box>
  );
}
