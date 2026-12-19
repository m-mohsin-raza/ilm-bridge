import "server-only";
import { DAYS_SHOWN } from "./calculate";
import { results, STUDENT_COLUMNS, type StudentRecord } from "./class-data";
import type { MessageRow } from "./messages";
import { createDb } from "./supabase/server";
import type { ParentPage } from "./types";
import { storedVoices } from "./voice";

// The parent page has no login: whoever has the private link can open it.
// So it is found only by the secret token, and only what the parent should see leaves this file.

type ApprovedMessage = Pick<MessageRow, "language" | "summary" | "tip" | "audio_url">;

export function toParentPage(
  student: StudentRecord,
  className: string,
  message: ApprovedMessage | null,
  voiceUrl: string | null = null,
): ParentPage {
  const { average, attendancePercent, topics, days } = results(student);
  return {
    studentName: student.name,
    className,
    // The page uses the language of the message, so a parent never sees half Urdu and half English.
    language: message?.language ?? student.preferred_language,
    message: message && { summary: message.summary, tip: message.tip, voiceUrl },
    attendancePercent,
    average,
    topics,
    days,
  };
}

/** Null if the link is wrong. */
export async function readParentPage(token: string): Promise<ParentPage | null> {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  const db = createDb();

  const { data: student, error } = await db
    .from("students")
    .select(`${STUDENT_COLUMNS}, classes!inner(name)`)
    .eq("parent_token", token)
    .order("date", { referencedTable: "attendance", ascending: false })
    .limit(DAYS_SHOWN, { referencedTable: "attendance" })
    .maybeSingle()
    .overrideTypes<StudentRecord & { classes: { name: string } }, { merge: false }>();
  if (error) throw new Error(`Could not read the parent page: ${error.message}`);
  if (!student) return null;

  // Only what the teacher approved. "sent" means it was approved and then opened in WhatsApp.
  const { data: message, error: messageError } = await db
    .from("messages")
    .select("language, summary, tip, audio_url")
    .eq("student_id", student.id)
    .eq("kind", "progress")
    .in("status", ["approved", "sent"])
    .order("approved_at", { ascending: false })
    .limit(1)
    .maybeSingle()
    .overrideTypes<ApprovedMessage, { merge: false }>();
  if (messageError) throw new Error(`Could not read the teacher's message: ${messageError.message}`);

  const path = message?.audio_url;
  const voiceUrl = path ? ((await storedVoices().links([path])).get(path) ?? null) : null;
  return toParentPage(student, student.classes.name, message, voiceUrl);
}
