import "server-only";
import { readStudents, WEEK_MS, type StudentRecord } from "./class-data";
import type { MessageRow } from "./messages";
import { newLinkEnd } from "./parent-link";
import { createDb } from "./supabase/server";

export type NewMessage = Pick<MessageRow, "student_id" | "language" | "kind" | "summary" | "tip" | "absence_date" | "noticed">;
export type LastProgress = Pick<MessageRow, "created_at" | "noticed">;

/** Where the messages of one class are kept: the database, or memory in sample mode. */
export interface MessageStore {
  students(): Promise<StudentRecord[]>;
  /** Everything to show: not skipped, and opened ones only if approved in the last 7 days or the parent wants to talk. */
  list(): Promise<MessageRow[]>;
  find(id: string): Promise<MessageRow | null>;
  /** Changes the message only if its status is still one of these. Null if it is not. */
  update(id: string, from: MessageRow["status"][], change: Partial<MessageRow>): Promise<MessageRow | null>;
  add(messages: NewMessage[]): Promise<MessageRow[]>;
  /** The newest progress message of each student in the last 31 days, also a deleted one. */
  lastProgress(): Promise<Map<string, LastProgress>>;
}

const COLUMNS = "id, student_id, language, kind, status, summary, tip, absence_date, audio_url, created_at, reply, alerted_at, noticed, wa_id, wa_status, wa_error";

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}

/** The "body" column. The greeting, name and link are added when reading, because the site address can change. */
export const storedBody = (m: { summary: string; tip: string | null }) => [m.summary, m.tip].filter(Boolean).join("\n\n");

export function databaseStore(classId: string): MessageStore {
  const db = createDb();
  const ofClass = () => db.from("messages").select(`${COLUMNS}, students!inner(class_id, status)`).eq("students.class_id", classId).eq("students.status", "active");

  async function find(id: string): Promise<MessageRow | null> {
    const { data, error } = await ofClass().eq("id", id).maybeSingle().overrideTypes<MessageRow, { merge: false }>();
    check("read the message", error);
    return data;
  }

  return {
    students: () => readStudents(classId),
    find,
    async list() {
      const since = new Date(Date.now() - WEEK_MS).toISOString();
      const { data, error } = await ofClass()
        .or(`status.in.(draft,approved),and(status.eq.sent,reply.eq.talk),and(status.eq.sent,approved_at.gte.${since})`)
        .overrideTypes<MessageRow[], { merge: false }>();
      check("read the messages", error);
      return data ?? [];
    },
    async update(id, from, change) {
      if (!(await find(id))) return null; // not a message of this class
      const extra: { body?: string; approved_at?: string | null; reply?: null; replied_at?: null; alerted_at?: null; wa_id?: null; wa_status?: null; wa_error?: null } = {};
      if (change.summary !== undefined) extra.body = storedBody({ summary: change.summary, tip: change.tip ?? null });
      if (change.status === "approved" && from.includes("draft")) extra.approved_at = new Date().toISOString();
      if (change.status === "draft") Object.assign(extra, { approved_at: null, reply: null, replied_at: null, alerted_at: null, wa_id: null, wa_status: null, wa_error: null }); // the text is new
      const { data, error } = await db
        .from("messages")
        .update({ ...change, ...extra })
        .eq("id", id)
        .in("status", from)
        .select(COLUMNS)
        .maybeSingle()
        .overrideTypes<MessageRow, { merge: false }>();
      check("save the message", error);
      // The parent is about to get this message, so a new phone may open the link again.
      if (data && (change.status === "approved" || change.status === "sent")) {
        const link = await db.from("students").update({ link_expires_at: newLinkEnd() }).eq("id", data.student_id);
        check("renew the parent link", link.error);
      }
      return data;
    },
    async add(messages) {
      if (messages.length === 0) return [];
      const { data, error } = await db
        .from("messages")
        .insert(messages.map((m) => ({ ...m, body: storedBody(m) })))
        .select(COLUMNS)
        .overrideTypes<MessageRow[], { merge: false }>();
      check("save the messages", error);
      return data ?? [];
    },
    async lastProgress() {
      const { data, error } = await db
        .from("messages")
        .select("student_id, created_at, noticed, students!inner(class_id)")
        .eq("students.class_id", classId)
        .eq("kind", "progress")
        .gte("created_at", new Date(Date.now() - 31 * 86_400_000).toISOString())
        .order("created_at", { ascending: true })
        .overrideTypes<(LastProgress & { student_id: string })[], { merge: false }>();
      check("read the last messages", error);
      return new Map((data ?? []).map((m) => [m.student_id, m])); // the newest comes last and stays
    },
  };
}
