"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "./avatar";
import type { SchoolResult } from "@/lib/school";
import { squarePhoto } from "@/lib/shrink-photo";

const LINK = "text-sm font-medium hover:underline disabled:opacity-50";

/** Shows the photo of a person, with buttons to change or remove it. It is saved straight away. */
export function PhotoPicker({ name, photo, save }: { name: string; photo: string | null; save: (form: FormData) => Promise<SchoolResult> }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function send(file: File | null) {
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      if (file) {
        const small = await squarePhoto(file).catch(() => null);
        if (!small) return setError("This file is not a photo we can open. Choose a JPG or PNG.");
        form.set("photo", small);
      }
      try {
        const result = await save(form);
        if (!result.ok) return setError(result.error);
        toast.success(file ? "Photo saved" : "Photo removed");
      } catch {
        setError("The photo was not saved. Check your internet and try again.");
      }
    });
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so the same file can be chosen again
    if (file) send(file);
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={name} photo={photo} className="size-20 bg-[#e6efff] text-2xl text-[#1448b0]" />
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <input ref={input} type="file" accept="image/*" aria-label={`Photo of ${name}`} onChange={choose} className="hidden" />
          <button type="button" disabled={isPending} onClick={() => input.current?.click()} className={`${LINK} text-[#1957d2]`}>{isPending ? "Saving..." : photo ? "Change photo" : "Add a photo"}</button>
          {photo ? <button type="button" disabled={isPending} onClick={() => send(null)} className={`${LINK} text-[#b02a2d]`}>Remove photo</button> : null}
        </div>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-[#b02a2d]">{error}</p> : null}
    </div>
  );
}
