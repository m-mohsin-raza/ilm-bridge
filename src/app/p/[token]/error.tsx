"use client";

import { Button } from "@/components/ui/button";

export default function ParentPageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fd] px-5 py-8">
      <section className="w-full max-w-[440px] rounded-[16px] bg-white p-6">
        <h1 className="text-lg font-bold text-[#131f35]">Something went wrong</h1>
        <p className="mt-2 text-sm leading-6 text-[#6c7688]">Your work on this page is still here. Check your internet and try again.</p>
        <Button type="button" onClick={reset} className="mt-5 h-11 rounded-[10px] px-5">Try again</Button>
      </section>
    </main>
  );
}
