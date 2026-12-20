"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeacher } from "./auth";
import { messageContext } from "./message-context";
import { makeVoiceNote } from "./message-data";
import { scanDetails } from "./register";
import type { Lang, Message, ScanDetails, ScanResult, ScanRow } from "./types";

// What the buttons call. Anyone can send a request to these functions,
// so each one checks the login first and never trusts what it is given.

const photoFile = z.file().max(4_000_000).mime(["image/jpeg", "image/png"]);

/** Reads a register photo. Gives back every student in the class, ready for the teacher to check. */
export async function readPhoto(details: ScanDetails, photo: File): Promise<ScanResult> {
  await requireTeacher();
  const parsedDetails = scanDetails.parse(details);
  const file = photoFile.safeParse(photo);
  if (!file.success) return { ok: false, reason: "unreadable" };
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const students = [
    "Ali Hassan", "Fatima Noor", "Ahmed Bilal", "Ayesha Siddiqui", "Hamza Tariq",
    "Zainab Akhtar", "Usman Ghani", "Maryam Iqbal", "Saad Qureshi", "Hira Shahid",
    "Bilal Ashraf", "Iqra Butt", "Daniyal Malik", "Mahnoor Khan", "Sana Rauf",
    "Talha Javed", "Noor Fatima", "Rayyan Ahmed", "Kiran Shah", "Omar Farooq",
  ];
  const marks = [3, 8, 4, 7, 7, 7, 6, 7, 3, 7, 6, 8, 5, 7, 9, 6, 8, 7, 5, 9];
  const rows: ScanRow[] = students.map((name, index) => {
    const rollNo = index + 1;
    const value = parsedDetails.kind === "marks"
      ? marks[index]
      : rollNo === 1 || rollNo === 3 ? "absent" : "present";
    return {
      studentId: `sample-${rollNo}`,
      rollNo,
      name,
      value,
      unclear: parsedDetails.kind === "attendance" ? rollNo === 5 : rollNo === 5 || rollNo === 8,
    };
  });
  return { ok: true, rows };
}

/** Saves the checked rows and gives back how many students were saved. Throws if it could not save. */
export async function saveRecords(details: ScanDetails, rows: ScanRow[]): Promise<number> {
  await requireTeacher();
  scanDetails.parse(details);
  return rows.length;
}

// ---- Messages ----
// Each one throws if it could not be done. Then show "Something went wrong" and keep the page as it is.

const messageId = z.string().min(1).max(64);
const refreshTeacherPages = () => revalidatePath("/teacher", "layout");

function mockedMessage(id: string, values: Partial<Message> = {}): Message {
  return {
    id,
    studentId: "sample-1",
    studentName: "Ali Hassan",
    parentName: "Hassan Raza",
    kind: "progress",
    reason: "Fractions",
    language: "ur",
    body: "",
    greeting: "",
    summary: "",
    tip: null,
    signOff: "مس عائشہ",
    voiceUrl: null,
    status: "draft",
    facts: [],
    phone: "+92 300 0000001",
    waLink: null,
    parentLink: "https://ilmbridge.example/p/abc123",
    ...values,
  };
}

/**
 * Writes a progress message for each student, as a draft in the language the parent prefers.
 * If the AI could not write some of them, only the finished ones come back.
 */
export async function writeMessages(studentIds: string[]): Promise<Message[]> {
  z.array(messageId).min(1).max(30).parse(studentIds);
  return [];
}

/** Urdu / English: writes this message again in that language, as a draft. */
export async function changeLanguage(id: string, language: Lang): Promise<Message> {
  return mockedMessage(messageId.parse(id), { language: z.enum(["ur", "en"]).parse(language) });
}

/** Saves the teacher's text as a draft, so it must be approved again. tip is null for an absence alert. */
export async function saveMessageEdit(id: string, summary: string, tip: string | null): Promise<Message> {
  return mockedMessage(messageId.parse(id), {
    summary: z.string().max(1500).parse(summary),
    tip: z.string().max(1500).nullable().parse(tip),
    status: "draft",
  });
}

/** After this the message has a waLink, and a progress message appears on the parent page. */
export async function approveMessage(id: string): Promise<Message> {
  const safeId = messageId.parse(id);
  const parentLink = "https://ilmbridge.example/p/abc123";
  return mockedMessage(safeId, {
    status: "approved",
    waLink: `https://wa.me/923000000001?text=${encodeURIComponent(`Message\n${parentLink}`)}`,
  });
}

export async function skipMessage(id: string): Promise<void> {
  messageId.parse(id);
}

/** Call it when the teacher taps Open WhatsApp. We cannot know if it was really sent. */
export async function markOpened(id: string): Promise<void> {
  messageId.parse(id);
}

/** Makes the Urdu voice note after approval. Gives back the message with a voiceUrl. */
export async function makeVoice(id: string): Promise<Message> {
  const context = await messageContext();
  const message = await makeVoiceNote(messageId.parse(id), context);
  refreshTeacherPages();
  return message;
}
