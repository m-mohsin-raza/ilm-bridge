"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkDigits, saveReply } from "./parent-access";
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
