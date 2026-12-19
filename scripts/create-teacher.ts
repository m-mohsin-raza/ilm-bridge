// Creates the demo teacher login and links it to the sample class.
// Run db/002-teacher-login.sql in Supabase first, then: npm run teacher:create
// The email and password are kept in .env.local (never committed). Safe to re-run.

import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type User } from "@supabase/supabase-js";

const envFile = path.join(process.cwd(), ".env.local");
config({ path: envFile, quiet: true });

const CLASS_NAME = "Class 6-A";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

function saveToEnv(name: string, value: string) {
  const text = readFileSync(envFile, "utf8");
  appendFileSync(envFile, `${text.endsWith("\n") ? "" : "\n"}${name}=${value}\n`);
}

async function main() {
  if (!url || !serviceKey) stop("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Check the database first, so we never create an account we cannot link.
  const { data: classes, error: classError } = await db.from("classes").select("id, teacher_id").eq("name", CLASS_NAME);
  if (classError) stop(`Run db/002-teacher-login.sql in Supabase first. (${classError.message})`);
  if (classes.length !== 1) stop(`Expected one "${CLASS_NAME}", found ${classes.length}. Run: npm run data:seed`);

  let email = process.env.DEMO_TEACHER_EMAIL;
  if (!email) {
    email = "ayesha@ilmbridge.example";
    saveToEnv("DEMO_TEACHER_EMAIL", email);
  }
  let password = process.env.DEMO_TEACHER_PASSWORD;
  if (!password) {
    password = randomBytes(9).toString("base64url");
    saveToEnv("DEMO_TEACHER_PASSWORD", password);
  }

  const { data: list, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listError) stop(`Could not read accounts: ${listError.message}`);
  let teacher: User | undefined = list.users.find((u) => u.email === email!.toLowerCase());

  if (teacher) {
    const { error } = await db.auth.admin.updateUserById(teacher.id, { password });
    if (error) stop(`Could not update the account: ${error.message}`);
  } else {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) stop(`Could not create the account: ${error.message}`);
    teacher = data.user;
  }

  const { error: linkError } = await db.from("classes").update({ teacher_id: teacher.id }).eq("id", classes[0].id);
  if (linkError) stop(`Could not link the class: ${linkError.message}`);

  // Prove the login works, using the same public key the app uses.
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!publicKey) stop("Account linked, but NEXT_PUBLIC_SUPABASE_ANON_KEY is missing, so the login was not tested.");
  const app = createClient(url, publicKey, { auth: { persistSession: false } });
  const { error: loginError } = await app.auth.signInWithPassword({ email, password });
  if (loginError) stop(`Account linked, but the test login failed: ${loginError.message}`);

  console.log(`Done. ${email} can log in and owns ${CLASS_NAME}.`);
  console.log("The password is DEMO_TEACHER_PASSWORD in .env.local.");
}

main();
