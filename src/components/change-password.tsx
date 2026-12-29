"use client";

import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { ErrorText, Field, BOX } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { Card } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changePassword } from "@/lib/auth-actions";
import { MIN_PASSWORD } from "@/lib/school";

const EMPTY = { current: "", next: "", again: "" };

/** email lets the browser save the new password with the right account. */
export function ChangePassword({ email }: { email: string }) {
  const [form, setForm] = useState(EMPTY);
  const [show, setShow] = useState(false);
  const { error, setError, isPending, save } = useSave();
  const box = (key: keyof typeof EMPTY, label: string) => (
    <Field id={`password-${key}`} label={label}>
      <Input id={`password-${key}`} type={show ? "text" : "password"} autoComplete={key === "current" ? "current-password" : "new-password"} maxLength={72} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={BOX} />
    </Field>
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.next !== form.again) return setError("The two new passwords are not the same.");
    save(() => changePassword(form.current, form.next), "Your password is changed", () => setForm(EMPTY));
  }

  return (
    <Card title="Change password" note={`At least ${MIN_PASSWORD} letters or numbers`} icon={KeyRound} tone="navy">
      <form onSubmit={submit} noValidate>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <fieldset disabled={isPending} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{box("current", "Current password")}</div>
          {box("next", "New password")}
          {box("again", "New password again")}
        </fieldset>
        <label className="mt-3 flex items-center gap-2 text-sm text-[#131f35]"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[#1957d2]" />Show the passwords</label>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={isPending} className="mt-5 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Change password"}</Button>
        <p className="mt-3 text-sm text-[#586478]">Your other phones and computers are logged out.</p>
      </form>
    </Card>
  );
}
