"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { SchoolResult } from "@/lib/school";

const FAILED = "It was not saved. Check your internet and try again.";

/** Runs one school action at a time and keeps the text to show if it did not work. */
export function useSave() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save<T extends object>(action: () => Promise<SchoolResult<T>>, message: string, done?: (result: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) return setError(result.error);
        toast.success(message);
        done?.(result);
      } catch {
        setError(FAILED);
      }
    });
  }

  return { error, setError, isPending, save };
}
