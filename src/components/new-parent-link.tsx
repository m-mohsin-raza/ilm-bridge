"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

/** Stops the old parent link on every phone. For a link that went to the wrong person, or is locked. */
export function NewParentLink({ reset }: { reset: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function run() {
    if (!window.confirm("Make a new parent link? The old link stops working on every phone, and the links of brothers and sisters with the same number stop too. Then send the parent a message, so they get the new one.")) return;
    setFailed(false);
    startTransition(async () => {
      try {
        await reset();
        toast.success("New link is ready. Send a message to share it.");
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <button type="button" disabled={isPending} onClick={run} className="text-left text-sm font-medium text-[#1957d2] hover:underline disabled:opacity-50">{isPending ? "Making a new link..." : "Reset link"}</button>
      {failed ? <span role="alert" className="block text-sm text-[#b02a2d]">Something went wrong. Try again.</span> : null}
    </>
  );
}
