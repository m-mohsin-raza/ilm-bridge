"use client";

import { ErrorCard } from "@/components/error-card";

export default function ParentPageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fd] px-5 py-8"><ErrorCard onRetry={reset} /></main>
  );
}
