"use server";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { record } from "@/lib/activity-data";
import { FIRST_PASSWORD, findClasses, findStaff, requireFirstPassword, requireStaff } from "@/lib/auth";
import { MIN_PASSWORD, type SchoolResult } from "@/lib/school";
import { sampleMode } from "@/lib/sample-mode";
import { createAuthClient, createDb } from "@/lib/supabase/server";

const WRONG = "Email or password is wrong. Please try again.";
const FAILED = "Something went wrong. Check your internet and try again.";
const LOGIN_TIMEOUT_MS = 8_000; // per try, so a bad connection never leaves the teacher waiting
const details = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) });

/** Logs in on the page of one portal. An account of the other portal is refused. If it fails, gives back the text to show. */
export async function login(page: "school" | "teacher", email: string, password: string): Promise<string> {
  const input = details.safeParse({ email, password });
  if (!input.success) return WRONG;
  if (sampleMode) {
    if (input.data.password === "wrong") return WRONG; // to see the red message
    redirect(page === "school" ? "/school/overview" : "/teacher");
  }

  let portal = "/teacher";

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
    const staff = data.user ? await findStaff(data.user.id) : null;
    const problem = !staff?.active ? "This account is turned off. Ask your school office."
      : staff.role === "admin" && page !== "school" ? "This is a school account. Please use the school login page."
      : staff.role === "teacher" && page !== "teacher" ? "This is a teacher account. Please use the teacher login page."
      : staff.role === "teacher" && (await findClasses(staff.id)).length === 0 ? "No class is linked to this account. Ask your school office."
      : null;
    if (problem) {
      await auth.signOut({ scope: "local" });
      return problem;
    }
    if (staff?.role === "admin") portal = "/school/overview";
    if (data.user?.app_metadata.first_password) portal = FIRST_PASSWORD;
  } catch (error) {
    console.error("Login failed:", error);
    return FAILED;
  }
  redirect(portal); // outside try, because redirect() works by throwing
}

/** Replaces the password from the school and opens the app. If it fails, gives back the text to show. */
export async function saveFirstPassword(password: string): Promise<string> {
  const email = await requireFirstPassword();
  const checked = z.string().min(MIN_PASSWORD).max(72).safeParse(password);
  if (!checked.success) return `Use at least ${MIN_PASSWORD} letters or numbers.`;
  if (sampleMode) redirect("/teacher");

  const { auth } = await createAuthClient(LOGIN_TIMEOUT_MS);
  // If the "new" password already works, it is the one from the school.
  const same = await auth.signInWithPassword({ email, password: checked.data });
  if (!same.error) return "This is the password from your school. Please choose a different one.";
  if (same.error.code !== "invalid_credentials") {
    return same.error.status === 429 ? "Too many tries. Please wait a minute and try again." : FAILED;
  }

  const { data } = await auth.getClaims();
  if (!data?.claims.sub) redirect("/login");
  const { error } = await createDb().auth.admin.updateUserById(data.claims.sub, {
    password: checked.data,
    app_metadata: { first_password: false },
  });
  if (error) {
    if (error.code === "weak_password") return "This password is too easy to guess. Please choose another one.";
    console.error("Saving the password failed:", error.message);
    return FAILED;
  }
  // A new login, because the old one still says that the password must be changed.
  const login = await auth.signInWithPassword({ email, password: checked.data });
  redirect(login.error ? "/login" : "/teacher");
}

const TOO_MANY = "Too many tries. Please wait a minute and try again.";

/** Someone who is logged in changes their own password. Their other devices are logged out. */
export async function changePassword(current: string, next: string): Promise<SchoolResult> {
  const checked = z.object({ current: z.string().min(1, "Type your current password.").max(200), next: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} letters or numbers for the new password.`).max(72, "Use 72 letters or fewer.") }).safeParse({ current, next });
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (current === next) return { ok: false, error: "The new password is the same as the old one." };
  if (sampleMode) return { ok: true };

  const me = await requireStaff();
  const { auth } = await createAuthClient(LOGIN_TIMEOUT_MS);
  const email = (await auth.getClaims()).data?.claims.email;
  if (!email) redirect("/login");
  // The old password is asked again, so nobody can change it on a computer that was left open.
  const old = await auth.signInWithPassword({ email, password: current });
  if (old.error) return { ok: false, error: old.error.code === "invalid_credentials" ? "The current password is wrong." : old.error.status === 429 ? TOO_MANY : FAILED };

  const { error } = await createDb().auth.admin.updateUserById(me.id, { password: next });
  if (error) {
    if (error.code === "weak_password") return { ok: false, error: "This password is too easy to guess. Please choose another one." };
    console.error("Changing the password failed:", error.message);
    return { ok: false, error: FAILED };
  }
  await record(me, "staff", "Changed their own password");
  const login = await auth.signInWithPassword({ email, password: next });
  if (login.error) redirect("/login");
  await auth.signOut({ scope: "others" });
  return { ok: true };
}

async function signOut(): Promise<void> {
  if (!sampleMode) {
    const { auth } = await createAuthClient();
    await auth.signOut({ scope: "local" });
  }
}

/** Logs out on this device and opens the teacher login. */
export async function logout(): Promise<void> {
  await signOut();
  redirect("/login/teacher");
}

export async function logoutSchool(): Promise<void> {
  await signOut();
  redirect("/login/school");
}
