"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { admissionForm, type AdmissionForm } from "./admission";
import { answerAdmission, insertAdmission, readAdmission } from "./admission-data";
import { record } from "./activity-data";
import { requireAdmin } from "./auth";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";
import { readSchoolDetails } from "./school-details-data";

/** Anybody can send this form, without a login. So it only adds one row, and only while the school takes admissions. */
export async function sendAdmission(form: AdmissionForm): Promise<SchoolResult> {
  const checked = admissionForm.safeParse(form);
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode || checked.data.website) return { ok: true }; // a robot does not learn that it was noticed
  const school = await readSchoolDetails();
  if (!school.isPublic || !school.admissionsOpen) return { ok: false, error: "The school does not take admission forms at the moment. Please call the school." };
  const from = await headers();
  const address = from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if ((await insertAdmission(checked.data, address)) === "busy") return { ok: false, error: "Too many forms were sent today. Please call the school, or try again tomorrow." };
  revalidatePath("/school", "layout");
  return { ok: true };
}

export async function declineAdmission(id: string, reason: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  const answer = z.string().trim().max(200, "Use 200 letters or fewer.").safeParse(reason);
  if (!answer.success) return { ok: false, error: answer.error.issues[0].message };
  if (sampleMode) return { ok: true };
  const old = await readAdmission(z.guid().parse(id));
  const done = old && (await answerAdmission(id, "declined", answer.data || null));
  if (done) await record(me, "students", `Did not accept the admission form of ${old.studentName}`);
  revalidatePath("/school", "layout");
  return done ? { ok: true } : { ok: false, error: "This form was already answered. Open the page again." };
}
