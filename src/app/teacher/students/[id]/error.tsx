"use client";

import { ErrorCard } from "@/components/error-card";

export default function StudentPageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-svh bg-white px-[22px] py-16"><ErrorCard onRetry={reset} /></main>
  );
}
