import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { MessageRow, Sender } from "./messages";

// The shape of what we send to WhatsApp and what it sends back. No network here, so it is easy to test: npm run test:messages

export const TEMPLATE = "ilm_student_update";
const LONGEST = 700; // WhatsApp allows 1,024 letters for the whole text. The parent page always has all of it.

export type WhatsAppStatus = "sending" | "sent" | "delivered" | "read" | "failed";

/** WhatsApp refuses line breaks and long gaps inside a template. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** The made-up numbers of the sample class, +92 300 000xxxx. They may belong to real people, so nothing is ever sent to them. */
export const isSampleNumber = (phone: string) => /^92300000\d{4}$/.test(phone.replace(/\D/g, ""));

/**
 * The school makes this template once in WhatsApp Manager, in English and Urdu:
 * "Assalam-o-Alaikum. This is {{1}}, the teacher of {{2}}. {{3}} See marks and attendance here: {{4}} Thank you."
 */
export function templateRequest(to: string, m: Pick<MessageRow, "language" | "summary" | "tip">, { teacherName, className }: Sender, parentLink: string) {
  const text = oneLine([m.summary, m.tip].filter(Boolean).join(" "));
  const parameters = [teacherName, className, text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text, parentLink];
  return {
    messaging_product: "whatsapp",
    to: to.replace(/\D/g, ""),
    type: "template",
    template: {
      name: TEMPLATE,
      language: { code: m.language },
      components: [{ type: "body", parameters: parameters.map((p) => ({ type: "text", text: oneLine(p) })) }],
    },
  };
}

/** Meta signs everything it sends with the app secret, so nobody else can change a status. */
export function isFromMeta(body: string, signature: string | null, secret: string): boolean {
  const right = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
  const sent = Buffer.from(signature ?? "");
  return sent.length === right.length && timingSafeEqual(sent, right);
}

const statusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  timestamp: z.coerce.number(),
  errors: z.array(z.object({ title: z.string().optional(), message: z.string().optional() })).optional(),
});
const webhookSchema = z.object({
  entry: z.array(z.object({ changes: z.array(z.object({ value: z.object({ statuses: z.array(z.unknown()).optional() }) })) })),
});

export type StatusUpdate = { id: string; status: "sent" | "delivered" | "read" | "failed"; at: number; error: string | null };

/** The status changes in one call from Meta. Everything else it sends, such as a parent's answer, is left out. */
export function statusUpdates(body: unknown): StatusUpdate[] {
  const read = webhookSchema.safeParse(body);
  if (!read.success) return [];
  return read.data.entry
    .flatMap((e) => e.changes.flatMap((c) => c.value.statuses ?? []))
    .flatMap((s) => {
      const status = statusSchema.safeParse(s);
      if (!status.success) return [];
      const [problem] = status.data.errors ?? [];
      return [{ id: status.data.id, status: status.data.status, at: status.data.timestamp * 1000, error: status.data.status === "failed" ? (problem?.title ?? problem?.message ?? "WhatsApp could not deliver it.") : null }];
    });
}

/** Calls can arrive in the wrong order, so a status only moves forward. */
export const MAY_REPLACE: Record<StatusUpdate["status"], WhatsAppStatus[]> = {
  sent: ["sending"],
  delivered: ["sending", "sent"],
  read: ["sending", "sent", "delivered"],
  failed: ["sending", "sent"],
};
