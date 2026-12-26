"use client";

import { useState, useTransition, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { logout, saveFirstPassword } from "@/lib/auth-actions";
import { MIN_PASSWORD } from "@/lib/school";

const BOX = "h-[50px] rounded-[10px] bg-white px-3 text-base";

export function PasswordForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} letters or numbers.`);
    if (password !== again) return setError("The two passwords are not the same.");
    setError("");
    startTransition(async () => {
      try {
        setError(await saveFirstPassword(password));
      } catch (error) {
        unstable_rethrow(error); // the redirect after it is saved
        setError("It was not saved. Check your internet and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        {/* Lets the browser save the new password with the right email. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div className="space-y-2">
          <Label htmlFor="new-password" className="text-sm text-[#131f35]">New password</Label>
          <Input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" maxLength={72} aria-describedby="password-help" value={password} onChange={(e) => setPassword(e.target.value)} className={BOX} />
          <p id="password-help" className="text-sm text-[#586478]">At least {MIN_PASSWORD} letters or numbers.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="again" className="text-sm text-[#131f35]">Type it again</Label>
          <Input id="again" type={show ? "text" : "password"} autoComplete="new-password" maxLength={72} value={again} onChange={(e) => setAgain(e.target.value)} className={BOX} />
        </div>
        <label className="flex items-center gap-2 text-sm text-[#131f35]">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4" />
          Show the password
        </label>
        {error ? <p role="alert" className="rounded-[10px] bg-[#feebe9] p-3 text-[15px] text-[#b02a2d]">{error}</p> : null}
        <Button type="submit" disabled={isPending} className="h-[50px] w-full rounded-[10px] text-base font-semibold">{isPending ? "Saving..." : "Save and open my class"}</Button>
      </form>
      <form action={logout} className="mt-5 text-center">
        <button type="submit" className="text-sm font-medium text-[#1957d2] hover:underline">Log out</button>
      </form>
    </>
  );
}
