"use server";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { findTeacher } from "@/lib/auth";
import { sampleMode } from "@/lib/sample-mode";
import { createAuthClient } from "@/lib/supabase/server";

const WRONG = "Email or password is wrong. Please try again.";
const FAILED = "Something went wrong. Check your internet and try again.";
const LOGIN_TIMEOUT_MS = 8_000; // per try, so a bad connection never leaves the teacher waiting
const details = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) });

/** Logs the teacher in and opens /teacher. If it fails, gives back the text to show. */
export async function login(email: string, password: string): Promise<string> {
  const input = details.safeParse({ email, password });
  if (!input.success) return WRONG;
  if (sampleMode) {
    if (input.data.password === "wrong") return WRONG; // to see the red message
    redirect("/teacher");
  }

  try {
    const { auth } = await createAuthClient(LOGIN_TIMEOUT_MS);
    let { data, error } = await auth.signInWithPassword(input.data);
    // No answer at all: one more try, because a new connection often works.
    if (isAuthRetryableFetchError(error)) ({ data, error } = await auth.signInWithPassword(input.data));
    if (error) {
      if (error.status === 429) return "Too many tries. Please wait a minute and try again.";
      if (error.code === "invalid_credentials") return WRONG;
      console.error("Login failed:", error.message);
      return FAILED;
    }
    if (!data.user || !(await findTeacher(data.user.id))) {
      await auth.signOut({ scope: "local" });
      return "No class is linked to this account. Ask your school office.";
    }
  } catch (error) {
    console.error("Login failed:", error);
    return FAILED;
  }
  redirect("/teacher"); // outside try, because redirect() works by throwing
}

/** Logs out on this device and opens /login. */
export async function logout(): Promise<void> {
  if (!sampleMode) {
    const { auth } = await createAuthClient();
    await auth.signOut({ scope: "local" });
  }
  redirect("/login");
}
