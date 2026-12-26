"use client";

import { ErrorCard } from "@/components/error-card";

// retry() loads the data again. reset() would only draw the same error again.
export default function SchoolError({ retry }: { retry: () => void }) {
  return <ErrorCard onRetry={retry} />;
}
