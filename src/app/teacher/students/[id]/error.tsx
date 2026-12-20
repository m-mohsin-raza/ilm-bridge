"use client";

import { Button } from "@/components/ui/button";

export default function StudentPageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-svh bg-white px-[22px] py-16">
      <section className="mx-auto max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-[#131f35]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[#586478]">Your work on this page is still here. Check your internet and try again.</p>
        <Button type="button" onClick={reset} className="mt-6 h-[46px] rounded-[10px] px-5">Try again</Button>
      </section>
    </main>
  );
}
