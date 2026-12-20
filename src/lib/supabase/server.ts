import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { cookieOptions } from "./cookie-options";

function env(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Add it to .env.local, or to the Vercel project settings.`);
  return value;
}

/** Knows who is logged in, from the login cookies. Uses the public key. With timeoutMs, a request that takes longer fails. */
export async function createAuthClient(timeoutMs?: number) {
  const store = await cookies();
  await io(); // Supabase reads the current time, so this must run per request
  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    {
      cookieOptions,
      global: timeoutMs
        ? { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }) }
        : undefined,
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Pages cannot set cookies. src/proxy.ts renews them instead.
          }
        },
      },
    },
  );
}

const READ_TIMEOUT_MS = 5_000;

/**
 * Drops a database read that gets no answer. Supabase then tries it again, up to 3 times.
 * Saves are left alone: a save that got no answer may still have worked.
 */
const fetchWithReadTimeout: typeof fetch = (url, init) =>
  init?.method === "GET" ? fetch(url, { ...init, signal: AbortSignal.timeout(READ_TIMEOUT_MS) }) : fetch(url, init);

/**
 * Full database access with the secret key, so it skips every database rule.
 * Server only. Call requireTeacher() first and always filter by the teacher's classId.
 */
export function createDb() {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    env("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
    { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchWithReadTimeout } },
  );
}
