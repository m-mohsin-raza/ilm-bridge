import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { requireFirstPassword } from "@/lib/auth";
import { PasswordForm } from "./password-form";

async function FirstPassword() {
  const email = await requireFirstPassword();
  return <PasswordForm email={email} />;
}

/** A teacher's first login: the password from the school is replaced by their own. */
export default function NewPasswordPage() {
  return (
    <main className="min-h-svh bg-white px-[22px] py-12 md:py-16">
      <div className="mx-auto max-w-[440px]">
        <Brand />
        <h1 className="mt-10 text-[28px] font-bold leading-tight text-[#0c2d6f]">Choose your own password</h1>
        <p className="mt-2 text-base text-[#586478]">The password from your school was only for the first time. Choose a new one that only you know.</p>
        <Suspense fallback={<div aria-hidden="true" className="mt-8 h-64 animate-pulse rounded-[16px] bg-[#f7f9fd]" />}>
          <FirstPassword />
        </Suspense>
      </div>
    </main>
  );
}
