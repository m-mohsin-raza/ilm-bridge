import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { findStaff } from "./auth";
import { newLink } from "./parent-link";
import { readSiblingIds } from "./siblings";
import { sampleMode } from "./sample-mode";
import { createAuthClient, createDb } from "./supabase/server";

// Who may open a parent page. A phone proves itself once, with the last 4 digits of the parent's number.
// After that a cookie remembers it. A new link has a new token, so every old cookie stops working.

const COOKIE = "ilm_parent"; // one for each link, because its path is the link
const TOKEN = /^[0-9a-f]{24}$/;
const MAX_TRIES = 5;

/** open: a known phone. preview: the class teacher or the school. check: ask for the digits. */
export type ParentAccess = "open" | "preview" | "check" | "expired" | "locked" | "none";

type LinkRow = {
  id: string;
  parent_phone: string | null;
  link_expires_at: string | null;
  link_tries: number;
  classes: { teacher_id: string | null };
};

async function findLink(token: string): Promise<LinkRow | null> {
  if (!TOKEN.test(token)) return null;
  const { data, error } = await createDb()
    .from("students")
    .select("id, parent_phone, link_expires_at, link_tries, classes!inner(teacher_id)")
    .eq("parent_token", token)
    .eq("status", "active")
    .maybeSingle()
    .overrideTypes<LinkRow, { merge: false }>();
  if (error) throw new Error(`Could not check the parent link: ${error.message}`);
  return data;
}

const proof = (token: string) => createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(`parent:${token}`).digest("hex");

async function isKnownPhone(token: string): Promise<boolean> {
  const saved = Buffer.from((await cookies()).get(COOKIE)?.value ?? "");
  const right = Buffer.from(proof(token));
  return saved.length === right.length && timingSafeEqual(saved, right);
}

/** The class teacher and the school may look without the digits. */
async function isOwnStaff(link: LinkRow): Promise<boolean> {
  const { data } = await (await createAuthClient()).auth.getClaims();
  if (!data?.claims.sub || data.claims.app_metadata?.first_password) return false;
  const staff = await findStaff(data.claims.sub);
  return Boolean(staff?.active && (staff.role === "admin" || staff.id === link.classes.teacher_id));
}

function linkState(link: LinkRow): "check" | "expired" | "locked" {
  if (link.link_tries >= MAX_TRIES) return "locked";
  const inTime = link.link_expires_at !== null && Date.parse(link.link_expires_at) > Date.now();
  return inTime && link.parent_phone ? "check" : "expired";
}

export async function parentAccess(token: string): Promise<ParentAccess> {
  if (sampleMode) return "open";
  const link = await findLink(token);
  if (!link) return "none";
  if (await isKnownPhone(token)) return "open";
  return (await isOwnStaff(link)) ? "preview" : linkState(link);
}

/** Checks the 4 digits, and remembers this phone if they are right. "wrong" may be tried again. */
export async function checkDigits(token: string, digits: string): Promise<"open" | "wrong" | "expired" | "locked" | "none"> {
  const link = await findLink(token);
  if (!link) return "none";
  const state = linkState(link);
  if (state !== "check") return state;

  // Count the try before looking at the digits, and only if nobody else counted one meanwhile.
  // So many guesses at the same moment still use up only the tries that are left.
  const db = createDb();
  const { data, error } = await db
    .from("students")
    .update({ link_tries: link.link_tries + 1 })
    .eq("id", link.id)
    .eq("link_tries", link.link_tries)
    .select("id");
  if (error) throw new Error(`Could not check the digits: ${error.message}`);
  if (data.length === 0) return "wrong";
  if (link.parent_phone!.slice(-4) !== digits) return link.link_tries + 1 >= MAX_TRIES ? "locked" : "wrong";

  const reset = await db.from("students").update({ link_tries: 0 }).eq("id", link.id);
  if (reset.error) throw new Error(`Could not open the link: ${reset.error.message}`);
  await remember(token);
  return "open";
}

async function remember(token: string): Promise<void> {
  (await cookies()).set(COOKIE, proof(token), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/p/${token}`,
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** This phone already proved the parent's number, so it may open the child with the same number too. Gives back that link. */
export async function rememberSibling(token: string, siblingId: string): Promise<string | null> {
  const studentId = await knownStudent(token);
  const sibling = studentId ? (await readSiblingIds(studentId)).find((s) => s.id === siblingId) : null;
  if (!sibling) return null;
  await remember(sibling.token);
  return sibling.token;
}

/** The parent's answer to an approved message of their own child. False if the message has changed. */
export async function saveReply(token: string, messageId: string, reply: "understood" | "talk"): Promise<boolean> {
  const studentId = await knownStudent(token);
  if (!studentId) return false;
  const { data, error } = await createDb()
    .from("messages")
    .update({ reply, replied_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("student_id", studentId)
    .in("status", ["approved", "sent"])
    .select("id");
  if (error) throw new Error(`Could not save the reply: ${error.message}`);
  return data.length > 0;
}

/**
 * Stops the old link on every phone. With classId, only for a student of that class.
 * The links of brothers and sisters stop too, because a phone with this link could open them.
 */
export async function resetLink(studentId: string, classId?: string): Promise<void> {
  let change = createDb().from("students").update(newLink()).eq("id", studentId);
  if (classId) change = change.eq("class_id", classId);
  const { data, error } = await change.select("id");
  if (error) throw new Error(`Could not make a new link: ${error.message}`);
  if (data.length === 0) throw new Error("There is no such student.");
  for (const sibling of await readSiblingIds(studentId)) {
    const stopped = await createDb().from("students").update(newLink()).eq("id", sibling.id);
    if (stopped.error) throw new Error(`Could not make a new link: ${stopped.error.message}`);
  }
}

/** The student's id, only for a phone that already passed the check. */
export async function knownStudent(token: string): Promise<string | null> {
  const link = await findLink(token);
  return link && (await isKnownPhone(token)) ? link.id : null;
}
