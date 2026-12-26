import "server-only";
import { z } from "zod";
import { sendNotification } from "web-push";
import { shortName } from "./calculate";
import type { StudentRecord } from "./class-data";
import type { MessageRow } from "./messages";
import type { Lang } from "./types";
import { createDb } from "./supabase/server";

// Free alerts on the parent's phone, through the browser. They need no app and cost nothing.
// An alert only says that there is a new message, because other people can see a locked screen.

const publicKey = process.env.ALERT_PUBLIC_KEY;
const privateKey = process.env.ALERT_PRIVATE_KEY;
const SITE = "https://ilm-bridge.vercel.app"; // tells the alert services who is sending
const KEEP_SECONDS = 2 * 24 * 60 * 60; // for a phone that is off now
const TIMEOUT_MS = 8_000;
const RETRY_AFTER_MS = 1_000; // a short break in the internet is often over by then

/** Null if this site has no alert keys. Then the parent page does not offer alerts. */
export const alertKey = () => (publicKey && privateKey ? publicKey : null);

// The server sends requests to this address, so only the real alert services are accepted.
const SERVICES = ["fcm.googleapis.com", ".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com"];
const isService = (host: string) => SERVICES.some((name) => (name.startsWith(".") ? host.endsWith(name) : host === name));

export const alertPhone = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000).refine((url) => {
    const { hostname, port } = new URL(url);
    return port === "" && isService(hostname);
  }),
  p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
  auth: z.string().regex(/^[\w-]{16,30}=*$/),
});
export type AlertPhone = z.infer<typeof alertPhone>;

type PhoneRow = AlertPhone & { id: string; student_id: string };

export async function savePhone(studentId: string, token: string, phone: AlertPhone): Promise<void> {
  const { error } = await createDb()
    .from("alert_phones")
    .upsert({ ...phone, student_id: studentId, link_token: token }, { onConflict: "student_id,endpoint" });
  if (error) throw new Error(`Could not turn on alerts: ${error.message}`);
}

export async function removePhone(studentId: string, endpoint: string): Promise<void> {
  const { error } = await createDb().from("alert_phones").delete().eq("student_id", studentId).eq("endpoint", endpoint);
  if (error) throw new Error(`Could not turn off alerts: ${error.message}`);
}

/**
 * True if the alert service took it. A phone that turned alerts off in its browser is forgotten.
 * If the service does not answer, it is tried once more. The same alert cannot show twice, because the new one replaces the old.
 */
async function send(phone: PhoneRow, text: string, lastTry = false): Promise<boolean> {
  try {
    await sendNotification({ endpoint: phone.endpoint, keys: { p256dh: phone.p256dh, auth: phone.auth } }, text, {
      vapidDetails: { subject: SITE, publicKey: publicKey!, privateKey: privateKey! },
      TTL: KEEP_SECONDS,
      timeout: TIMEOUT_MS,
      urgency: "high",
    });
    return true;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await createDb().from("alert_phones").delete().eq("id", phone.id);
      return false;
    }
    const refused = status !== undefined && status < 500;
    if (!refused && !lastTry) {
      await new Promise((done) => setTimeout(done, RETRY_AFTER_MS));
      return send(phone, text, true);
    }
    console.error("Phone alert failed:", status ?? (error instanceof Error ? error.message : error));
    return false;
  }
}

function alertText(language: Lang, about: { child: string; from?: "school" } | { className: string }, token: string): string {
  const urdu = language === "ur";
  const notice = "className" in about;
  return JSON.stringify({
    title: urdu ? "اسکول کا نیا پیغام" : "New message from school",
    body: notice
      ? urdu ? `${about.className} کے لیے نیا نوٹس` : `New notice for ${about.className}`
      : about.from === "school"
        ? urdu ? `${about.child} کے بارے میں اسکول کا پیغام پڑھیں` : `Read the school's message about ${about.child}`
      : urdu ? `${about.child} کے بارے میں ٹیچر کا پیغام پڑھیں` : `Read the teacher's message about ${about.child}`,
    language,
    url: `/p/${token}`,
  });
}

/** Alerts every phone of the class about a new notice. Gives back for how many students. Never throws, like alertParents(). */
export async function alertClass(classId: string, className: string): Promise<number> {
  if (!alertKey()) return 0;
  try {
    const { data, error } = await createDb()
      .from("alert_phones")
      .select("id, student_id, link_token, endpoint, p256dh, auth, students!inner(parent_token, preferred_language)")
      .eq("students.class_id", classId)
      .eq("students.status", "active")
      .overrideTypes<(PhoneRow & { link_token: string; students: { parent_token: string; preferred_language: Lang } })[], { merge: false }>();
    if (error) throw new Error(error.message);
    const phones = data.filter((p) => p.link_token === p.students.parent_token);
    const results = await Promise.all(phones.map((p) => send(p, alertText(p.students.preferred_language, { className }, p.link_token))));
    return new Set(phones.filter((_, i) => results[i]).map((p) => p.student_id)).size;
  } catch (error) {
    console.error("Class alerts:", error instanceof Error ? error.message : error);
    return 0;
  }
}

/** An alert does not say that it is about money. Gives back the students whose parent got one. Never throws, like alertParents(). */
export async function alertAboutFees(studentIds: string[]): Promise<string[]> {
  if (!alertKey() || studentIds.length === 0) return [];
  try {
    const wanted = new Set(studentIds);
    // All phones, because hundreds of ids would make the address of the request too long.
    const { data, error } = await createDb()
      .from("alert_phones")
      .select("id, student_id, link_token, endpoint, p256dh, auth, students!inner(name, parent_token, preferred_language)")
      .eq("students.status", "active")
      .overrideTypes<(PhoneRow & { link_token: string; students: { name: string; parent_token: string; preferred_language: Lang } })[], { merge: false }>();
    if (error) throw new Error(error.message);
    const phones = data.filter((p) => wanted.has(p.student_id) && p.link_token === p.students.parent_token);
    const results = await Promise.all(phones.map((p) => send(p, alertText(p.students.preferred_language, { child: shortName(p.students.name), from: "school" }, p.link_token))));
    return [...new Set(phones.filter((_, i) => results[i]).map((p) => p.student_id))];
  } catch (error) {
    console.error("Fee alerts:", error instanceof Error ? error.message : error);
    return [];
  }
}

/**
 * Alerts the parents of approved messages. Gives back the ids of messages where at least one phone was alerted.
 * Never throws: the message is approved already, and WhatsApp still works.
 */
export async function alertParents(messages: MessageRow[], students: StudentRecord[]): Promise<Set<string>> {
  const alerted = new Set<string>();
  if (!alertKey() || messages.length === 0) return alerted;
  try {
    const db = createDb();
    const byId = new Map(students.map((s) => [s.id, s]));
    const { data, error } = await db
      .from("alert_phones")
      .select("id, student_id, link_token, endpoint, p256dh, auth")
      .in("student_id", messages.map((m) => m.student_id))
      .overrideTypes<(PhoneRow & { link_token: string })[], { merge: false }>();
    if (error) throw new Error(error.message);

    await Promise.all(messages.map(async (message) => {
      const student = byId.get(message.student_id);
      if (!student) return;
      const phones = data.filter((p) => p.student_id === student.id && p.link_token === student.parent_token);
      const results = await Promise.all(phones.map((phone) => send(phone, alertText(message.language, { child: shortName(student.name) }, student.parent_token))));
      if (results.includes(true)) alerted.add(message.id);
    }));
    if (alerted.size > 0) {
      const saved = await db.from("messages").update({ alerted_at: new Date().toISOString() }).in("id", [...alerted]);
      if (saved.error) throw new Error(saved.error.message);
    }
  } catch (error) {
    console.error("Phone alerts:", error instanceof Error ? error.message : error);
  }
  return alerted;
}
