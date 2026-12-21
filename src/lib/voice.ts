import "server-only";
import { randomUUID } from "node:crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { greeting, type MessageRow, type Sender } from "./messages";
import { createDb } from "./supabase/server";
import type { Lang } from "./types";

// Voice notes in Urdu and English. The voices are free and need no key.
// The files are private: "audio_url" in the database is only the file's path, and pages get a link that expires.

// There is no Pakistani English voice, so English uses the closest accent. It also says names well.
const VOICES: Record<Lang, string> = { ur: "ur-PK-UzmaNeural", en: "en-IN-NeerjaNeural" };
const BUCKET = "voice-notes";
const LINK_SECONDS = 24 * 60 * 60;

/** Where the voice files are kept: Supabase Storage, or memory in sample mode. */
export interface VoiceStore {
  /** Gives back the path to save in "audio_url". */
  save(messageId: string, audio: Buffer): Promise<string>;
  /** Links that play these files. A file without a link is left out. */
  links(paths: string[]): Promise<Map<string, string>>;
  remove(path: string): Promise<void>;
}

/** What the voice says: the approved text, without the web link and the name at the end, which the greeting already says. */
export function voiceText(m: Pick<MessageRow, "kind" | "language" | "summary" | "tip">, sender: Sender): string {
  const text = [greeting(m.kind, m.language, sender), m.summary, m.tip].filter(Boolean).join("\n\n");
  // In Urdu, "کسر (Fractions)" would be said twice.
  const spoken = m.language === "ur" ? text.replace(/\s*\([A-Za-z][A-Za-z\s&,'-]*\)/g, "") : text;
  return spoken
    .replace(/&/g, "&amp;") // the voice service reads this as XML
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function speakOnce(text: string, language: Lang): Promise<Buffer> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 10_000, synthesisTimeoutMs: 25_000 });
  try {
    await tts.setMetadata(VOICES[language], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const parts: Buffer[] = [];
    for await (const part of tts.toStream(text).audioStream) parts.push(part as Buffer);
    const audio = Buffer.concat(parts);
    if (audio.length < 5_000) throw new Error("The voice came back empty.");
    return audio;
  } finally {
    tts.close();
  }
}

/** Text to mp3. Tries twice, because the free service sometimes drops a connection. */
export async function speak(text: string, language: Lang): Promise<Buffer> {
  try {
    return await speakOnce(text, language);
  } catch (error) {
    console.error("Voice note, first try:", error);
    return speakOnce(text, language);
  }
}

export function storedVoices(): VoiceStore {
  const files = createDb().storage.from(BUCKET);
  return {
    async save(messageId, audio) {
      const path = `${messageId}/${randomUUID()}.mp3`;
      const { error } = await files.upload(path, audio, { contentType: "audio/mpeg" });
      if (error) throw new Error(`Could not save the voice note: ${error.message}`);
      return path;
    },
    async links(paths) {
      if (paths.length === 0) return new Map();
      const { data, error } = await files.createSignedUrls(paths, LINK_SECONDS);
      // The text matters more than the voice, so the page still opens without it.
      if (error) console.error("Could not link the voice notes:", error.message);
      return new Map((data ?? []).flatMap((f) => (f.path && f.signedUrl ? [[f.path, f.signedUrl]] : [])));
    },
    async remove(path) {
      const { error } = await files.remove([path]);
      if (error) throw new Error(`Could not delete the old voice note: ${error.message}`);
    },
  };
}
