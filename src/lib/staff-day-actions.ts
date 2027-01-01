"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { counted } from "./activity";
import { nameOf, record } from "./activity-data";
import { requireAdmin, requireTeacher } from "./auth";
import { isAway, staffDayForm, type StaffStatus } from "./cover";
import { LEAVE_ERRORS, leaveAnswer, leaveError, leaveForm, type LeaveForm } from "./leave";
import { fullDate } from "./messages";
import { todayInPakistan } from "./register";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";
import { readSchool } from "./school-data";
import { answerStaffLeave, insertStaffLeave, saveStaffDay, saveSubstitute, withdrawStaffLeave } from "./staff-day-data";

// Each one checks the login first and never trusts what it is given.

const refresh = () => { revalidatePath("/school", "layout"); revalidatePath("/teacher", "layout"); };
const day = z.iso.date();

export async function saveStaffAttendance(date: string, statuses: Record<string, StaffStatus>): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = staffDayForm.parse(statuses);
  if (day.parse(date) > todayInPakistan()) return { ok: false, error: "This day has not come yet." };
  if (Object.keys(checked).length === 0) return { ok: false, error: "Mark at least one person." };
  if (!sampleMode) {
    await saveStaffDay(date, checked);
    await record(me, "staff", `Staff attendance of ${fullDate(date)}: ${counted(Object.values(checked).filter(isAway).length, "person", "people")} away`);
  }
  refresh();
  return { ok: true };
}

export async function setSubstitute(date: string, lesson: { classId: string; start: string; absentId: string }, teacherId: string | null): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (sampleMode) return { ok: true };
  const checked = z.object({ classId: z.guid(), start: z.string().max(5), absentId: z.guid() }).parse(lesson);
  const substitute = z.guid().nullable().parse(teacherId);
  const result = await saveSubstitute(day.parse(date), checked, substitute, await readSchool());
  if (result.ok) await record(me, "staff", async () => `${substitute ? await nameOf.staff(substitute) : "Nobody"} takes the ${checked.start} lesson of ${await nameOf.staff(checked.absentId)} in ${await nameOf.class(checked.classId)}, ${fullDate(date)}`);
  refresh();
  return result;
}

export async function answerTeacherLeave(id: string, approve: boolean, answer: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  const checked = leaveAnswer.safeParse({ approve, answer });
  if (!checked.success) return { ok: false, error: checked.error.issues[0].message };
  if (sampleMode) return { ok: true };
  const done = await answerStaffLeave(z.guid().parse(id), checked.data.approve, checked.data.answer || null);
  if (done) await record(me, "staff", async () => `${approve ? "Approved" : "Declined"} leave of ${await nameOf.staff(done.staffId)}`);
  refresh();
  return done ? { ok: true } : { ok: false, error: "This request was already answered. Open the page again." };
}

export async function askForOwnLeave(form: LeaveForm): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  const checked = leaveForm.safeParse(form);
  const wrong = !checked.success ? leaveError(checked.error) : sampleMode ? null : await insertStaffLeave(teacher.id, checked.data);
  if (wrong) return { ok: false, error: LEAVE_ERRORS[wrong].en };
  refresh();
  return { ok: true };
}

export async function takeBackLeave(id: string): Promise<SchoolResult> {
  const teacher = await requireTeacher();
  if (!sampleMode) await withdrawStaffLeave(teacher.id, z.guid().parse(id));
  refresh();
  return { ok: true };
}
