"use client";

import { Button } from "@/components/ui/button";

type Props = {
  onRetry: () => void;
  retrying?: boolean;
  text?: string;
  urdu?: boolean; // also in Urdu, for parents
};

export function ErrorCard({ onRetry, retrying = false, text = "Check your internet and try again.", urdu = false }: Props) {
  return (
    <main className="bg-white px-[22px] py-16">
      <section className="mx-auto max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-7">
        <h1 className="text-xl font-semibold text-[#131f35]">Something went wrong</h1>
        <p className="mt-2 text-base text-[#586478]">{text}</p>
        {urdu ? <p dir="rtl" lang="ur" className="mt-3 text-right font-urdu leading-[2.2] text-[#586478]">صفحہ نہیں کھل سکا۔ انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔</p> : null}
        <Button type="button" onClick={onRetry} disabled={retrying} className="mt-6 h-[46px] rounded-[10px] px-5">
          {retrying ? "Trying again..." : "Try again"}
        </Button>
      </section>
    </main>
  );
}
