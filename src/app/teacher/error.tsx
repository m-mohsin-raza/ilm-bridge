"use client";

import { ErrorCard } from "@/components/error-card";

// retry() loads the data again. reset() would only draw the same error again.
export default function TeacherError({ retry }: { retry: () => void }) {
  return <main className="min-h-svh bg-white px-[22px] py-16"><ErrorCard onRetry={retry} /></main>;
}
