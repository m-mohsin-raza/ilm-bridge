"use client";

import { ErrorCard } from "@/components/error-card";

export default function ParentPageError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fd] px-5 py-8"><ErrorCard onRetry={retry} urdu /></main>
  );
}
