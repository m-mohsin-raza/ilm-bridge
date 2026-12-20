"use client";

import { ErrorCard } from "@/components/error-card";

export default function ParentPageError({ retry }: { retry: () => void }) {
  return <ErrorCard onRetry={retry} urdu />;
}
