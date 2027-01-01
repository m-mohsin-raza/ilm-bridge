"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { leaveError, leaveForm, type LeaveError, type LeaveForm } from "./leave";
import { insertLeave } from "./leave-data";
import { bookSlot, cancelSlot } from "./meeting-data";
import { checkDigits, knownStudent, rememberSibling, saveReply } from "./parent-access";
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

/** Asks the class teacher for leave. Gives back what is wrong, "failed" for a phone that was not checked, or null when it is sent. */
export async function askForLeave(token: string, form: LeaveForm): Promise<LeaveError | "failed" | null> {
  const checked = leaveForm.safeParse(form);
  if (!checked.success) return leaveError(checked.error);
  if (sampleMode) return null;
  const studentId = await knownStudent(tokenText.parse(token));
  if (!studentId) return "failed";
  const wrong = await insertLeave(studentId, checked.data);
  if (wrong) return wrong;
  revalidatePath("/p/[token]", "layout");
  revalidatePath("/teacher", "layout");
  return null;
}

/** The first parent who asks gets the time. */
export async function bookMeeting(token: string, id: string): Promise<"booked" | "taken" | "already" | "failed"> {
  const studentId = await knownStudent(tokenText.parse(token));
  if (!studentId) return "failed";
  const result = await bookSlot(studentId, z.guid().parse(id));
  revalidatePath("/p/[token]", "layout");
  revalidatePath("/teacher", "layout");
  return result;
}

export async function cancelMeeting(token: string, id: string): Promise<"cancelled" | "failed"> {
  const studentId = await knownStudent(tokenText.parse(token));
  if (!studentId) return "failed";
  await cancelSlot(studentId, z.guid().parse(id));
  revalidatePath("/p/[token]", "layout");
  revalidatePath("/teacher", "layout");
  return "cancelled";
}

/** The address of a brother's or sister's page. Null if this phone may not open it. */
export async function openSibling(token: string, siblingId: string): Promise<string | null> {
  const next = await rememberSibling(tokenText.parse(token), z.guid().parse(siblingId));
  return next && `/p/${next}`;
}
