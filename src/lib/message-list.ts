import type { Message } from "./types";

// How the list of messages is searched, filtered and grouped. No database here: npm run test:messages

export const FILTERS = {
  all: "All messages",
  draft: "To approve",
  ready: "Approved, not sent",
  sent: "Sent",
  talk: "Parent wants to talk",
} as const;
export type Filter = keyof typeof FILTERS;
export const isFilter = (text: unknown): text is Filter => typeof text === "string" && Object.hasOwn(FILTERS, text);

type Listed = Pick<Message, "id" | "studentId" | "studentName" | "parentName" | "phone" | "reason" | "status" | "reply" | "alerted" | "whatsapp" | "writtenAt">;

const reached = (m: Listed) => m.status === "sent" || m.alerted || (m.whatsapp !== null && m.whatsapp.status !== "failed");

export function inFilter(message: Listed, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "draft") return message.status === "draft";
  if (message.status !== "approved" && message.status !== "sent") return false;
  return filter === "talk" ? message.reply === "talk" : (filter === "sent") === reached(message);
}

/** By student, parent, topic or phone. "0300" also finds "+92 300". */
export function inSearch(message: Listed, search: string): boolean {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  if ([message.studentName, message.parentName, message.reason].some((v) => v.toLowerCase().includes(text))) return true;
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length >= 3 && /^[\d\s+()-]+$/.test(text) && message.phone.replace(/\D/g, "").includes(digits);
}

/** One entry for each child, in the order of the list. Earlier messages are folded away, but never one that waits for the teacher. */
export function byStudent<T extends Listed>(messages: T[]): { studentId: string; shown: T[]; earlier: T[] }[] {
  return [...Map.groupBy(messages, (m) => m.studentId)].map(([studentId, all]) => {
    const newest = all.toSorted((a, b) => b.writtenAt.localeCompare(a.writtenAt));
    const waits = (m: T, i: number) => i === 0 || m.status === "draft" || m.reply === "talk";
    return { studentId, shown: newest.filter(waits), earlier: newest.filter((m, i) => !waits(m, i)) };
  });
}
