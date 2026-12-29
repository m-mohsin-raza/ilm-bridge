// Shared by create-teacher.ts and create-school.ts.
// Makes a login whose email and password are kept in .env.local (never committed). Safe to re-run.

import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const envFile = path.join(process.cwd(), ".env.local");
config({ path: envFile, quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!url || !serviceKey) stop("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
export const db = createClient(url, serviceKey, { auth: { persistSession: false } });

function readOrSave(name: string, makeValue: () => string): string {
  const saved = process.env[name];
  if (saved) return saved;
  const value = makeValue();
  const text = readFileSync(envFile, "utf8");
  appendFileSync(envFile, `${text.endsWith("\n") ? "" : "\n"}${name}=${value}\n`);
  return value;
}

/** Stops before anything is made if db/004-school-portal.sql was not run. */
export async function checkDatabase() {
  const { error } = await db.from("staff").select("user_id").limit(1);
  if (error) stop(`Run db/004-school-portal.sql in Supabase first. (${error.message})`);
}

/** who is "TEACHER" or "SCHOOL": the login is DEMO_<who>_EMAIL and DEMO_<who>_PASSWORD. */
export async function makeLogin(who: "TEACHER" | "SCHOOL", person: { email: string; name: string; role: "admin" | "teacher" }) {
  const email = readOrSave(`DEMO_${who}_EMAIL`, () => person.email).toLowerCase();
  const password = readOrSave(`DEMO_${who}_PASSWORD`, () => randomBytes(9).toString("base64url"));

  const { data: list, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listError) stop(`Could not read accounts: ${listError.message}`);
  const old = list.users.find((u) => u.email === email);
  const { data, error } = old
    ? await db.auth.admin.updateUserById(old.id, { password })
    : await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) stop(`Could not save the account: ${error.message}`);
  const id = data.user.id;

  const { error: staffError } = await db.from("staff").upsert({ user_id: id, name: person.name, email, role: person.role, active: true, ...(person.role === "admin" ? { position: "office" } : {}) });
  if (staffError) stop(`Could not save the person: ${staffError.message}`);
  return { id, email, password };
}

/** Proves the login works, using the same public key the app uses. */
export async function testLogin({ email, password }: { email: string; password: string }) {
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!publicKey) stop("Account saved, but NEXT_PUBLIC_SUPABASE_ANON_KEY is missing, so the login was not tested.");
  const app = createClient(url!, publicKey, { auth: { persistSession: false } });
  const { error } = await app.auth.signInWithPassword({ email, password });
  if (error) stop(`Account saved, but the test login failed: ${error.message}`);
}
