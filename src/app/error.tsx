"use client";

import { ErrorCard } from "@/components/error-card";

/** For the login page, and anything the pages below do not catch themselves. */
export default function AppError({ retry }: { retry: () => void }) {
  return <ErrorCard onRetry={retry} />;
}
