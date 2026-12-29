import "server-only";
import { headers } from "next/headers";
import { requireClassTeacher } from "./auth";
import { writeWithGemini, type MessageContext } from "./message-data";
import { databaseStore } from "./message-store";
import { alertParents } from "./phone-alerts";
import { sampleMode } from "./sample-mode";
import { speak, storedVoices } from "./voice";
import { sendWhatsApp, whatsappReady } from "./whatsapp";

/** The address parents open: the main site, or the address that is open now on a laptop or a Vercel test link. */
async function siteUrl(): Promise<string> {
  const main = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (main && process.env.VERCEL_ENV === "production") return `https://${main}`;
  const host = (await headers()).get("host") ?? "localhost:3000";
  return `${process.env.VERCEL ? "https" : "http"}://${host}`;
}

/** Checks the login, then gives everything needed to work with the messages of the open class. Only for its class teacher. */
export async function messageContext(): Promise<MessageContext> {
  const teacher = await requireClassTeacher();
  const base = { teacherName: teacher.name, className: teacher.className, siteUrl: await siteUrl(), speak };
  if (sampleMode) {
    const { sampleStore, sampleVoices, sampleWrite } = await import("./sample-messages");
    return { ...base, store: sampleStore, write: sampleWrite, voices: sampleVoices };
  }
  return { ...base, store: databaseStore(teacher.classId), write: writeWithGemini, voices: storedVoices(), alert: alertParents, ...(whatsappReady ? { whatsapp: sendWhatsApp } : {}) };
}
