import "server-only";
import { headers } from "next/headers";
import { requireClassTeacher } from "./auth";
import { writeWithGemini, type MessageContext } from "./message-data";
import { databaseStore } from "./message-store";
import { sampleMode } from "./sample-mode";
import { speak, storedVoices } from "./voice";

/** The address parents open. On Vercel it is always the main site, never a preview address that may need a login. */
async function siteUrl(): Promise<string> {
  const main = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (main) return `https://${main}`;
  return `http://${(await headers()).get("host") ?? "localhost:3000"}`;
}

/** Checks the login, then gives everything needed to work with the messages of the open class. Only for its class teacher. */
export async function messageContext(): Promise<MessageContext> {
  const teacher = await requireClassTeacher();
  const base = { teacherName: teacher.name, className: teacher.className, siteUrl: await siteUrl(), speak };
  if (sampleMode) {
    const { sampleStore, sampleVoices, sampleWrite } = await import("./sample-messages");
    return { ...base, store: sampleStore, write: sampleWrite, voices: sampleVoices };
  }
  return { ...base, store: databaseStore(teacher.classId), write: writeWithGemini, voices: storedVoices() };
}
