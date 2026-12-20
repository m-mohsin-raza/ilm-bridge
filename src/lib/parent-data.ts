import "server-only";
import { DAYS_SHOWN } from "./calculate";
import { results, STUDENT_COLUMNS, WEEK_MS, type StudentRecord } from "./class-data";
import type { MessageRow } from "./messages";
import { createDb } from "./supabase/server";
import type { ParentPage } from "./types";
import { storedVoices } from "./voice";

// The parent page has no login: whoever has the private link can open it.
// So it is found only by the secret token, and only what the parent should see leaves this file.

type ApprovedMessage = Pick<MessageRow, "language" | "summary" | "tip" | "audio_url" | "absence_date">;

/** The alert stays on the page for a week, and goes away if the teacher corrects the attendance. */
function isCurrent(alert: ApprovedMessage, student: StudentRecord): boolean {
  const { absence_date: date } = alert;
  return date !== null
    && Date.now() - Date.parse(date) < WEEK_MS
    && student.attendance.some((a) => a.date === date && a.status === "absent");
}

export function toParentPage(
  student: StudentRecord,
  className: string,
  message: ApprovedMessage | null,
  alert: ApprovedMessage | null = null,
  links: Map<string, string> = new Map(),
): ParentPage {
  const absence = alert && isCurrent(alert, student) ? alert : null;
  const voiceUrl = (m: ApprovedMessage) => (m.audio_url && links.get(m.audio_url)) || null;
  const { average, attendancePercent, topics, days } = results(student);
  return {
    studentName: student.name,
    className,
    // The page uses the language of the message, so a parent never sees half Urdu and half English.
    language: message?.language ?? absence?.language ?? student.preferred_language,
    absence: absence && { summary: absence.summary, language: absence.language, voiceUrl: voiceUrl(absence) },
    message: message && { summary: message.summary, tip: message.tip, voiceUrl: voiceUrl(message) },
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
  const latest = async (kind: MessageRow["kind"]) => {
    const { data, error: messageError } = await db
      .from("messages")
      .select("language, summary, tip, audio_url, absence_date")
      .eq("student_id", student.id)
      .eq("kind", kind)
      .in("status", ["approved", "sent"])
      .order(kind === "absence" ? "absence_date" : "approved_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .overrideTypes<ApprovedMessage, { merge: false }>();
    if (messageError) throw new Error(`Could not read the teacher's message: ${messageError.message}`);
    return data;
  };
  const [message, alert] = await Promise.all([latest("progress"), latest("absence")]);

  const links = await storedVoices().links([message, alert].flatMap((m) => m?.audio_url ?? []));
  return toParentPage(student, student.classes.name, message, alert, links);
}
