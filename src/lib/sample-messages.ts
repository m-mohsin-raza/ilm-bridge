import "server-only";
import type { MessageStore, NewMessage } from "./message-store";
import { absenceText, type MessageRow, type ToWrite } from "./messages";
import { sampleRecords } from "./sample-class";
import type { VoiceStore } from "./voice";

// Sample mode only: messages kept in memory, so every button works without keys.
// Restart "npm run dev" to start again.

const TEXT = {
  ur: {
    summary:
      "علی کے سائنس اور انگریزی میں نمبر اچھے ہیں۔ ریاضی میں کسر (Fractions) مشکل لگ رہی ہے، دونوں ٹیسٹوں میں 10 میں سے 3 نمبر آئے۔",
    tip: "آج گھر پر روٹی کے چار برابر حصے کریں اور علی سے پوچھیں کہ آدھی روٹی میں کتنے حصے ہیں۔",
  },
  en: {
    summary:
      "Ali has good marks in Science and English. Fractions in Maths is still difficult, with 3 out of 10 in both quizzes.",
    tip: "Today at home, cut a roti into four equal parts and ask Ali how many parts make half a roti.",
  },
};

function newRow(message: NewMessage, id: string): MessageRow {
  return { ...message, id, status: "draft", audio_url: null, created_at: new Date().toISOString() };
}

/** The 7 messages in the design: 2 absent and 5 progress. */
function startRows(): MessageRow[] {
  const date = "2026-12-18";
  const absent = sampleRecords().filter((s) => s.attendance.some((a) => a.date === date && a.status === "absent"));
  const base = { language: "ur", absence_date: null } as const;
  return [
    ...absent.map((s) =>
      newRow(
        { ...base, student_id: s.id, kind: "absence", summary: absenceText(s.name, date, "ur"), tip: null, absence_date: date },
        `absence-${s.roll_no}`,
      ),
    ),
    ...[1, 3, 5, 9, 13].map((rollNo) =>
      newRow({ ...base, ...TEXT.ur, student_id: `sample-${rollNo}`, kind: "progress" }, `progress-${rollNo}`),
    ),
  ];
}

// Kept on globalThis, because the dev server loads this file again after every change.
const memory = globalThis as { sampleMessageRows?: MessageRow[] };
const rows = () => (memory.sampleMessageRows ??= startRows());

export const sampleStore: MessageStore = {
  students: async () => sampleRecords(),
  list: async () => rows().filter((m) => m.status !== "skipped"),
  async find(id) {
    const row = rows().find((m) => m.id === id);
    return row ? { ...row } : null; // a copy, like the database gives
  },
  async update(id, from, change) {
    const row = rows().find((m) => m.id === id && from.includes(m.status));
    return row ? { ...Object.assign(row, change) } : null;
  },
  async add(messages) {
    const added = messages.map((m) => newRow(m, crypto.randomUUID()));
    rows().push(...added);
    return added;
  },
  lastProgress: async () => new Map(rows().filter((m) => m.kind === "progress").map((m) => [m.student_id, m])),
};

/** The voice is real in sample mode too, it needs no key. The whole file is inside the link. */
export const sampleVoices: VoiceStore = {
  save: async (_id, audio) => `data:audio/mpeg;base64,${audio.toString("base64")}`,
  links: async (paths) => new Map(paths.map((path) => [path, path])),
  remove: async () => {},
};

/** The same example text for everyone, after a short wait, like the real AI. */
export async function sampleWrite(students: ToWrite[]) {
  await new Promise((done) => setTimeout(done, 1500));
  return new Map(students.map((s) => [s.rollNo, TEXT[s.language]]));
}
