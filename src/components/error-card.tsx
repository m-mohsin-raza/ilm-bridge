"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

const ERROR_TITLE = "Something went wrong";
const ERROR_DESCRIPTION = "Your work on this page is still here. Check your internet and try again.";

type ErrorCardProps = {
  onRetry: () => void;
  retrying?: boolean;
  title?: string;
  description?: string;
  retryLabel?: string;
  onSecondaryAction?: () => void;
  secondaryLabel?: string;
};

export function ErrorCard({
  onRetry,
  retrying = false,
  title = ERROR_TITLE,
  description = ERROR_DESCRIPTION,
  retryLabel = "Try again",
  onSecondaryAction,
  secondaryLabel,
}: ErrorCardProps) {
  return (
    <section className="mx-auto w-full max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-center shadow-sm sm:p-8">
      <h1 className="text-xl font-semibold text-[#131f35]">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-[#586478]">{description}</p>
      <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <Button type="button" onClick={onRetry} disabled={retrying} className="h-[46px] w-full rounded-[10px] px-5 sm:w-auto">{retryLabel}</Button>
        {onSecondaryAction && secondaryLabel ? (
          <Button type="button" variant="outline" onClick={onSecondaryAction} className="h-[46px] w-full rounded-[10px] px-5 sm:w-auto">{secondaryLabel}</Button>
        ) : null}
      </div>
    </section>
  );
}

export function ErrorTestSwitch({ children }: { children: ReactNode }) {
  const [showError, setShowError] = useState(false);

  useEffect(() => {
    setShowError(new URLSearchParams(window.location.search).get("state") === "error");
  }, []);

  if (showError) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-white px-[22px] py-12">
        <ErrorCard onRetry={() => window.location.assign(window.location.pathname)} />
      </main>
    );
  }

  return children;
}
