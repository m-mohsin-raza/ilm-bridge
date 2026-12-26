"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkDigits, knownStudent, saveReply } from "./parent-access";
import { alertPhone, removePhone, savePhone, type AlertPhone } from "./phone-alerts";
import { sampleMode } from "./sample-mode";

// What a parent can do without a login. The link and the remembered phone are checked in parent-access.ts.

const tokenText = z.string().max(64);

/** The last 4 digits of the parent's number. "open" means the page can be shown now. */
export async function openParentLink(token: string, digits: string) {
  const result = await checkDigits(tokenText.parse(token), z.string().regex(/^\d{4}$/).parse(digits));
  if (result === "open") revalidatePath("/p/[token]", "layout");
  return result;
}

export async function replyToMessage(token: string, messageId: string, reply: "understood" | "talk"): Promise<boolean> {
  const answer = z.enum(["understood", "talk"]).parse(reply);
  if (sampleMode) return true;
  const saved = await saveReply(tokenText.parse(token), z.guid().parse(messageId), answer);
  if (saved) revalidatePath("/teacher", "layout");
  return saved;
}

export async function turnAlertsOn(token: string, phone: AlertPhone): Promise<boolean> {
  const checked = alertPhone.parse(phone);
  const studentId = await knownStudent(tokenText.parse(token));
  if (studentId) await savePhone(studentId, token, checked);
  return studentId !== null;
}

export async function turnAlertsOff(token: string, endpoint: string): Promise<void> {
  const studentId = await knownStudent(tokenText.parse(token));
  if (studentId) await removePhone(studentId, z.string().max(1000).parse(endpoint));
}
