"use client";

import { useState, useTransition, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/lib/auth-actions";

export function LoginForm({ page }: { page: "school" | "teacher" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        setError(await login(page, email, password));
      } catch (error) {
        unstable_rethrow(error); // the redirect after a correct login
        setError("Something went wrong. Check your internet and try again.");
      }
    });
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="email" className="text-sm text-[#131f35]">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder={page === "school" ? "office@school.example" : "ayesha@school.example"}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          className="h-[50px] rounded-[10px] bg-white px-3 text-base placeholder:text-[#8e9ab0]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-sm text-[#131f35]">Password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className="h-[50px] rounded-[10px] bg-white px-3 pr-16 text-base"
          />
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowPassword((current) => !current)}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 h-9 -translate-y-1/2 px-2 text-primary hover:bg-transparent"
          >
            {showPassword ? "Hide" : "Show"}
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-[10px] border border-[#f3c7c3] bg-[#feebe9] px-3 py-2.5 text-sm text-[#b02a2d]">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={isPending}
        className="h-[52px] w-full rounded-[10px] text-base font-semibold md:h-[46px]"
      >
        {isPending ? "Logging in..." : "Log in"}
      </Button>
    </form>
  );
}
