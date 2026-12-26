"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "./auth";
import { alertUnpaid, insertFees, removeUnpaid, savePaid, saveReminded } from "./fee-data";
import { feeForm, type FeeForm } from "./fees";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";

// What the buttons on the fees page call. Only the school may use them.
// They throw if something could not be saved. In sample mode nothing is saved.

const feeIds = z.array(z.guid()).min(1).max(5000);
const refresh = () => revalidatePath("/school/fees");

export async function addFees(form: FeeForm): Promise<SchoolResult<{ added: number }>> {
  await requireAdmin();
  const checked = feeForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true, added: 1 };
  const result = await insertFees(checked.data);
  refresh();
  return result;
}

export async function setFeePaid(id: string, paid: boolean): Promise<SchoolResult> {
  await requireAdmin();
  if (sampleMode) return { ok: true };
  const result = await savePaid(z.guid().parse(id), z.boolean().parse(paid));
  refresh();
  return result;
}

/** Paid fees are kept. */
export async function deleteFees(ids: string[]): Promise<SchoolResult> {
  await requireAdmin();
  if (!sampleMode) await removeUnpaid(feeIds.parse(ids));
  refresh();
  return { ok: true };
}

/** Free alerts on the parents' phones. alerted: how many parents got one. */
export async function alertFees(ids: string[]): Promise<SchoolResult<{ alerted: number }>> {
  await requireAdmin();
  const alerted = sampleMode ? 0 : await alertUnpaid(feeIds.parse(ids));
  refresh();
  return alerted > 0 ? { ok: true, alerted } : { ok: false, error: "No phone alert was sent, because no parent here has turned on alerts. Use WhatsApp instead." };
}

/** After WhatsApp was opened with the reminder. */
export async function feeOpenedInWhatsapp(id: string): Promise<SchoolResult> {
  await requireAdmin();
  if (!sampleMode) await saveReminded([z.guid().parse(id)]);
  refresh();
  return { ok: true };
}
