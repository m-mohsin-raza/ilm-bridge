import "server-only";
import type { MessageRow, Sender } from "./messages";
import { createDb } from "./supabase/server";
import { isSampleNumber, MAY_REPLACE, templateRequest, type StatusUpdate } from "./whatsapp-message";

// Automatic WhatsApp from the school's own number, through Meta's Cloud API.
// Without these two keys the app works as before: the teacher opens WhatsApp and taps send.
const token = process.env.WHATSAPP_TOKEN;
const phoneId = process.env.WHATSAPP_PHONE_ID;
const site = process.env.WHATSAPP_API_URL || "https://graph.facebook.com"; // another address only for tests
const version = process.env.WHATSAPP_API_VERSION || "v23.0";
export const whatsappReady = Boolean(token && phoneId);

const TIMEOUT_MS = 15_000;
const RETRY_FOR_MS = 10 * 60 * 1000;

export type SendResult = { ok: true; id: string } | { ok: false; error: string };
export type SendWhatsApp = (phone: string | null, message: MessageRow, sender: Sender, parentLink: string) => Promise<SendResult>;

/** Why this number cannot get a message, or null. Checked before anything is sent. */
export function numberProblem(phone: string | null): string | null {
  if (!phone) return "No WhatsApp number is saved for this parent.";
  return isSampleNumber(phone) ? "This is a made-up sample number, so nothing was sent." : null;
}

/** Never throws. error is ready to show to the teacher. */
export const sendWhatsApp: SendWhatsApp = async (phone, message, sender, parentLink) => {
  const problem = numberProblem(phone);
  if (problem) return { ok: false, error: problem };
  try {
    const answer = await fetch(`${site}/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(templateRequest(phone!, message, sender, parentLink)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await answer.json().catch(() => null);
    const id = body?.messages?.[0]?.id;
    if (answer.ok && typeof id === "string") return { ok: true, id };
    console.error("WhatsApp refused a message:", answer.status, body?.error?.code, body?.error?.message);
    return { ok: false, error: "WhatsApp did not accept this message. You can open WhatsApp and send it yourself." };
  } catch (error) {
    console.error("WhatsApp did not answer:", error instanceof Error ? error.name : error);
    return { ok: false, error: "WhatsApp did not answer, so we are not sure if it was sent. Check with the parent before sending again." };
  }
};

/** Saves what Meta tells us. False: Meta should send it again, because our message is not saved yet. */
export async function saveStatus({ id, status, at, error: problem }: StatusUpdate): Promise<boolean> {
  const db = createDb();
  const change = { wa_status: status, wa_error: problem, ...(status === "failed" ? { status: "approved" } : {}) };
  const saved = await db.from("messages").update(change).eq("wa_id", id).in("wa_status", MAY_REPLACE[status]).select("id");
  if (saved.error) throw new Error(`Could not save the WhatsApp status: ${saved.error.message}`);
  if (saved.data.length > 0) return true;
  const known = await db.from("messages").select("id").eq("wa_id", id).maybeSingle();
  if (known.error) throw new Error(`Could not read the message: ${known.error.message}`);
  return known.data !== null || Date.now() - at > RETRY_FOR_MS;
}
