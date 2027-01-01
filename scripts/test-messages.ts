// Checks the parent messages: the facts, the checks on the AI's text, approval and WhatsApp links.
// Needs no keys, internet or database. Run: npm run test:messages

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DAYS_READ, results } from "../src/lib/class-data";
import {
  approve, editMessage, listMessages, makeVoiceNote, opened, rewriteIn, sendMany, skip, writeProgress, type MessageContext,
} from "../src/lib/message-data";
import { absenceText, momentInPakistan, problemWith, progressFacts, progressReason, showPhone, whatsappLink, type ToWrite } from "../src/lib/messages";
import { byStudent, inFilter, inSearch } from "../src/lib/message-list";
import { toParentPage } from "../src/lib/parent-data";
import { sampleRecords } from "../src/lib/sample-class";
import { sampleStore, sampleWrite } from "../src/lib/sample-messages";
import { voiceText } from "../src/lib/voice";
import { isFromMeta, isSampleNumber, statusUpdates, templateRequest } from "../src/lib/whatsapp-message";

let count = 0;
async function check(name: string, run: () => void | Promise<void>) {
  await run();
  count += 1;
  console.log(`ok  ${name}`);
}

const students = sampleRecords();
const numbers = (rollNo: number) => results(students.find((s) => s.roll_no === rollNo)!);
const ali: ToWrite = { rollNo: 1, name: "Ali Hassan", language: "en", needsHelp: true, attendanceIsLow: false, facts: progressFacts(numbers(1)) };
const tip = "Cut a roti into 4 parts and ask which part is half.";
const problem = (summary: string, more: Partial<ToWrite> = {}, home = tip) => problemWith({ ...ali, ...more }, { summary, tip: home });

const files = new Set<string>(); // the voice files that exist
let saved = 0;
const context: MessageContext = {
  store: sampleStore,
  teacherName: "Miss Ayesha",
  className: "Class 6-A",
  siteUrl: "https://example.test",
  write: sampleWrite,
  voices: {
    save: async (id) => (files.add(`${id}-${++saved}`), `${id}-${saved}`),
    links: async (paths) => new Map(paths.filter((p) => files.has(p)).map((p) => [p, `https://files.test/${p}`])),
    remove: async (path) => void files.delete(path),
  },
  speak: async (text) => Buffer.from(text),
};
const get = async (id: string) => (await listMessages(context)).find((m) => m.id === id);

async function main() {
  await check("facts: Ali's weak topic, strong topics and attendance", () => {
    assert.deepEqual(ali.facts, [
      { title: "Fractions (Maths)", lines: ["30% overall", "Quiz 1: 3 out of 10", "Quiz 3: 3 out of 10"] },
      { title: "Doing well", lines: ["Geometry (Maths) 80%", "Comprehension (English) 80%", "Grammar (Urdu) 80%"] },
      { title: "Attendance", lines: ["22 of 25 days present", "3 absent"] },
    ]);
  });
  await check("reason in the list", () => {
    assert.deepEqual([1, 3, 5, 2].map((r) => progressReason(numbers(r))), ["Fractions", "Attendance and marks", "Tenses", "Progress"]);
  });

  await check("AI text: correct numbers pass, invented numbers do not", () => {
    assert.equal(problem("Ali got 3 out of 10 in both Fractions quizzes."), null);
    assert.match(problem("Ali got 4 out of 10 in the Fractions quiz.")!, /number 4/);
    assert.match(problem("علی کے ۱۰ میں سے ۴ نمبر آئے اور مدد چاہیے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔")!, /number 4/);
    assert.equal(problem("علی کے ۱۰ میں سے ۳ نمبر آئے اور مدد چاہیے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔"), null);
  });
  await check("AI text: wrong language, Devanagari, links and empty text are refused", () => {
    assert.equal(problem("Ali got 3 out of 10 in both quizzes.", { language: "ur" }), "wrong language");
    assert.equal(problem("علی کو کسر میں مدد چاہیے، 3 نمبر آئے۔"), "wrong language");
    assert.equal(problem("अली को भिन्न में मदद चाहिए, 3 नंबर आए।", { language: "ur" }), "not in Urdu script");
    assert.equal(problem("Ali got 3 out of 10. See www.example.com"), "contains a link");
    assert.equal(problem("Ali got 3 out of 10 and needs his parents."), "uses he, she or they");
    assert.equal(problem("Ali got 3 out of 10. Please help them."), "uses he, she or they");
    assert.equal(problem("علی بہت اچھا کام کر رہا ہے، 3 نمبر آئے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔"), "shows a gender");
    assert.equal(problem("علی قواعد (Grammar) میں اچھے ہیں۔ کسر میں 3 نمبر آئے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔"), "shows a gender");
    assert.equal(problem("علی کا قواعد (Grammar) میں کام اچھا ہے۔ کسر میں 3 نمبر آئے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔"), null);
    assert.equal(problem("علی کے نمبر قواعد (Grammar) میں اچھے ہیں۔ کسر میں 3 نمبر آئے۔", { language: "ur" }, "آج گھر پر روٹی کے چار حصے کریں۔"), null);
    assert.equal(problem("Ok."), "too short");
  });

  await check("absence alert: fixed text in both languages", () => {
    assert.equal(
      absenceText("Ali Hassan", "2026-12-18", "ur"),
      "Ali Hassan کی جمعہ 18 دسمبر کو اسکول سے غیر حاضری لگی ہے۔ اگر کوئی مسئلہ ہو تو اسی نمبر پر بتا دیں۔",
    );
    assert.match(absenceText("Ali Hassan", "2026-12-18", "en"), /absent from school on Friday 18 December\./);
  });
  await check("phone numbers and WhatsApp links", () => {
    assert.equal(showPhone("923000000001"), "+92 300 0000001");
    assert.equal(whatsappLink("+92 300-0000001", "a b&c"), "https://wa.me/923000000001?text=a%20b%26c");
    assert.equal(whatsappLink(null, "x"), null);
  });

  await check("list: 2 absent and 5 progress, none can be sent yet", async () => {
    const list = await listMessages(context);
    assert.deepEqual(list.map((m) => `${m.studentName}: ${m.reason}`), [
      "Ali Hassan: Absent on 18 December", "Ahmed Bilal: Absent on 18 December",
      "Ali Hassan: Fractions", "Ahmed Bilal: Attendance and marks", "Hamza Tariq: Tenses", "Saad Qureshi: Fractions", "Daniyal Malik: Tenses",
    ]);
    assert.ok(list.every((m) => m.status === "draft" && m.waLink === null));
  });
  await check("a draft cannot be opened in WhatsApp", async () => {
    await assert.rejects(opened("progress-1", context));
    assert.equal((await get("progress-1"))!.status, "draft");
  });
  await check("approve: the link carries exactly the text the teacher saw", async () => {
    const before = (await get("progress-1"))!;
    const after = await approve("progress-1", context);
    assert.equal(after.body, before.body);
    assert.equal(new URL(after.waLink!).searchParams.get("text"), before.body);
    assert.ok(after.body.includes("https://example.test/p/sample-1"));
    await assert.rejects(approve("progress-1", context), /has changed/);
    await opened("progress-1", context);
    assert.equal((await get("progress-1"))!.status, "sent");
  });
  await check("edit: must be approved again, even after it was opened", async () => {
    const edited = await editMessage("progress-1", "New text", "New tip", context);
    assert.deepEqual([edited.status, edited.waLink, edited.summary, edited.tip], ["draft", null, "New text", "New tip"]);
    await assert.rejects(editMessage("progress-1", "Text", null, context), /tip is empty/);
  });
  await check("change language: becomes a draft in that language", async () => {
    await approve("absence-1", context);
    const english = await rewriteIn("absence-1", "en", context);
    assert.deepEqual([english.status, english.language, english.tip], ["draft", "en", null]);
    assert.match(english.body, /^Assalam-o-Alaikum,\n\nI hope you are doing well\. This is Miss Ayesha, the teacher of Class 6-A\.\n\nAli Hassan was absent/);
    assert.ok(english.body.includes("https://example.test/p/sample-1"));
  });
  await check("write again: replaces the draft instead of adding a second one", async () => {
    const [message] = await writeProgress(["sample-1"], context);
    assert.equal(message.id, "progress-1");
    assert.equal((await listMessages(context)).length, 7);
    await assert.rejects(writeProgress(["someone-else"], context));
  });
  await check("skip: leaves the list", async () => {
    await skip("progress-3", context);
    assert.equal(await get("progress-3"), undefined);
  });

  await check("voice: says the text without brackets, and special characters are safe", () => {
    const text = voiceText({ kind: "progress", language: "ur", summary: "کسر (Fractions) میں 3/4 & <b>", tip: "گھر (10 منٹ)" }, context);
    assert.equal(text, "السلام علیکم محترم والدین،\n\nامید ہے آپ خیریت سے ہوں گے۔ یہ پیغام کلاس 6-A سے Miss Ayesha کی طرف سے ہے۔\n\nکسر میں 3/4 &amp; &lt;b&gt;\n\nگھر (10 منٹ)");
  });

  await check("voice: only for approved messages, and made once", async () => {
    const [m] = await writeProgress(["sample-5"], context);
    await assert.rejects(makeVoiceNote(m.id, context), /Approve/);
    await approve(m.id, context);
    const voice = await makeVoiceNote(m.id, context);
    assert.equal(voice.voiceUrl, `https://files.test/${m.id}-1`);
    assert.equal((await makeVoiceNote(m.id, context)).voiceUrl, voice.voiceUrl);
    assert.equal((await opened(m.id, context)).voiceUrl, voice.voiceUrl);
  });

  await check("voice: an edit or skip deletes the old voice", async () => {
    const m = (await listMessages(context)).find((x) => x.voiceUrl)!;
    assert.equal((await editMessage(m.id, "نیا پیغام", "نئی سرگرمی", context)).voiceUrl, null);
    assert.equal(files.size, 0);
    await approve(m.id, context);
    await makeVoiceNote(m.id, context);
    assert.equal(files.size, 1);
    await skip(m.id, context);
    assert.equal(files.size, 0);
  });

  await check("voice: nothing is kept if the text changes while it is made", async () => {
    const [m] = await writeProgress(["sample-9"], context);
    await approve(m.id, context);
    const speak = async () => {
      await editMessage(m.id, "بدلا ہوا پیغام", "سرگرمی", context);
      await approve(m.id, context);
      return Buffer.from("old");
    };
    await assert.rejects(makeVoiceNote(m.id, { ...context, speak }), /has changed/);
    assert.equal(files.size, 0);
    assert.equal((await get(m.id))?.voiceUrl, null);
  });

  await check("voice: English keeps its brackets and uses the English voice", async () => {
    const english = { kind: "progress", language: "en", summary: "Comprehension (Urdu) is good.", tip: null } as const;
    assert.match(voiceText(english, context), /Comprehension \(Urdu\) is good/);
    const m = (await listMessages(context)).find((x) => x.kind === "progress" && x.status === "draft")!;
    await rewriteIn(m.id, "en", context);
    await approve(m.id, context);
    const used: string[] = [];
    const speak: MessageContext["speak"] = async (text, language) => { used.push(language); return Buffer.from(text); };
    assert.ok((await makeVoiceNote(m.id, { ...context, speak })).voiceUrl);
    assert.deepEqual(used, ["en"]);
    assert.equal((await rewriteIn(m.id, "ur", context)).voiceUrl, null); // a new language needs a new voice
  });

  await check("delete: works after the message was opened in WhatsApp", async () => {
    const [m] = await writeProgress(["sample-9"], context);
    await approve(m.id, context);
    await opened(m.id, context);
    await skip(m.id, context);
    assert.equal(await get(m.id), undefined);
  });

  await check("voice: an absence alert has one too", async () => {
    await approve("absence-1", context);
    assert.ok((await makeVoiceNote("absence-1", context)).voiceUrl);
  });

  await check("parent page: the absence shows for a week, and only while the register says absent", () => {
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
    const alert = (date: string) => ({ id: "m1", language: "ur" as const, summary: "Absent", tip: null, audio_url: "voice", absence_date: date });
    const page = (status: "absent" | "present", ago: number) =>
      toParentPage({ ...students[3], attendance: [{ date: day(ago), status }] }, "Class 6-A", null, alert(day(ago)), new Map([["voice", "https://files.test/voice"]]));
    assert.deepEqual(page("absent", 2).absence, { id: "m1", reply: null, summary: "Absent", language: "ur", voiceUrl: "https://files.test/voice", approvedAt: null });
    assert.equal(page("present", 2).absence, null);
    assert.equal(page("absent", 9).absence, null);
  });

  await check("parent page: right numbers, and nothing private", () => {
    const row = { language: "en" as const, summary: "Text", tip: "Tip", audio_url: null, absence_date: null, id: "m1", reply: "talk" as const, status: "approved", student_id: "secret" };
    const page = toParentPage(students[3], "Class 6-A", row);
    assert.deepEqual([page.studentName, page.attendancePercent, page.average, page.days.length], ["Ayesha Siddiqui", 84, 68, 25]);
    assert.deepEqual(page.message, { id: "m1", reply: "talk", summary: "Text", tip: "Tip", voiceUrl: null, approvedAt: null });
    assert.deepEqual(Object.keys(page).sort(), [
      "absence", "attendancePercent", "average", "className", "days", "events", "exams", "fees", "homework", "language", "leave", "meetings", "message", "notes", "notices", "papers", "photo", "practice", "progress", "siblings", "studentName", "timetable", "today", "topics", "updates",
    ]);
    assert.equal(toParentPage(students[0], "Class 6-A", null).message, null);
  });

  await check("parent page: recent updates are newest first, with older messages on the right day in Pakistan", () => {
    const older = { id: "m2", language: "en" as const, summary: "Old text", tip: null, audio_url: null, absence_date: null, approved_at: "2099-01-01T20:30:00Z" };
    const { updates } = toParentPage(students[0], "Class 6-A", null, null, new Map(), [older]);
    assert.deepEqual(updates[0], { kind: "message", date: "2099-01-02", summary: "Old text", language: "en" });
    assert.equal(updates.length, 3);
    assert.deepEqual(updates.map((u) => u.date), updates.map((u) => u.date).sort().reverse());
    assert.deepEqual(momentInPakistan("2026-12-20T17:14:23Z", "en"), { day: "Sunday 20 December", time: "10:14 PM" });
  });

  await check("an older message keeps the attendance it was written from", async () => {
    const before = (await get("progress-13"))!.facts.at(-1)!.lines;
    const later = Array.from({ length: 6 }, (_, i) => ({ date: `2099-01-0${i + 1}`, status: "absent" as const }));
    const store = { ...sampleStore, students: async () => sampleRecords().map((s) => ({ ...s, attendance: [...s.attendance, ...later] })) };
    const after = (await listMessages({ ...context, store })).find((m) => m.id === "progress-13")!;
    assert.deepEqual(after.facts.at(-1)!.lines, before);
    assert.ok(DAYS_READ >= 25 + 31, "enough days are read from the database");
  });

  await check("a draft made while the AI was writing is replaced, not doubled", async () => {
    const write: MessageContext["write"] = async (list) => {
      await writeProgress(["sample-15"], context);
      return sampleWrite(list);
    };
    await writeProgress(["sample-15"], { ...context, write });
    assert.equal((await listMessages(context)).filter((m) => m.studentId === "sample-15").length, 1);
  });


  await check("WhatsApp: the template has no line breaks and is not too long", () => {
    const { to, template } = templateRequest("+92 311 1234567", { language: "ur", summary: "Line one.\n\nLine two.", tip: "x".repeat(900) }, { teacherName: "Miss Ayesha", className: "Class 6-A" }, "https://example.test/p/1");
    const [name, , text, link] = template.components[0].parameters.map((p) => p.text);
    assert.deepEqual([to, template.language.code, name, link], ["923111234567", "ur", "Miss Ayesha", "https://example.test/p/1"]);
    assert.ok(text.startsWith("Line one. Line two. xxx") && text.length === 700 && text.endsWith("…"));
  });
  await check("WhatsApp: nothing is ever sent to the sample numbers", async () => {
    assert.ok(isSampleNumber("+92 300 0003001") && students.every((s) => isSampleNumber(s.parent_phone!)) && !isSampleNumber("923111234567"));
    const [draft] = await writeProgress([students[1].id], context);
    await approve(draft.id, context);
    let calls = 0;
    const [result] = await sendMany([draft.id], { ...context, whatsapp: async () => (calls++, { ok: true, id: "never" }) });
    assert.deepEqual([calls, result.status, result.whatsapp?.status], [0, "approved", "failed"]);
  });
  await check("WhatsApp: only Meta's signature is accepted", () => {
    const body = '{"entry":[]}';
    const right = `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;
    assert.deepEqual([isFromMeta(body, right, "secret"), isFromMeta(`${body} `, right, "secret"), isFromMeta(body, right, "other"), isFromMeta(body, null, "secret")], [true, false, false, false]);
  });
  await check("WhatsApp: statuses are read, everything else is left out", () => {
    const value = { messages: [{ text: "hi" }], statuses: [{ id: "a", status: "read", timestamp: "1766900000" }, { id: "b", status: "failed", timestamp: "1766900000", errors: [{ title: "Not on WhatsApp" }] }, { id: "c", status: "deleted", timestamp: "1" }] };
    assert.deepEqual(statusUpdates({ entry: [{ changes: [{ value }] }] }).map((s) => [s.id, s.status, s.error]), [["a", "read", null], ["b", "failed", "Not on WhatsApp"]]);
    assert.deepEqual(statusUpdates("nonsense"), []);
  });
  const listed = (id: string, more: object = {}) => ({
    id, studentId: "s1", studentName: "Ali Hassan", parentName: "Hassan Raza", phone: "+92 300 0000001", reason: "Fractions",
    status: "approved" as const, reply: null, alerted: false, whatsapp: null, writtenAt: "2026-12-01T05:00:00Z", ...more,
  });
  await check("list: each message is in the right filter", () => {
    const filters = (m: object) => (["draft", "ready", "sent", "talk"] as const).filter((f) => inFilter(listed("a", m), f));
    assert.deepEqual(filters({ status: "draft" }), ["draft"]);
    assert.deepEqual(filters({}), ["ready"]);
    assert.deepEqual(filters({ alerted: true }), ["sent"]);
    assert.deepEqual(filters({ whatsapp: { status: "failed", error: null } }), ["ready"]); // it did not arrive
    assert.deepEqual(filters({ status: "sent", reply: "talk" }), ["sent", "talk"]);
    assert.deepEqual(filters({ status: "skipped" }), []);
  });
  await check("list: search by student, parent, topic and phone", () => {
    for (const text of ["", " ali ", "RAZA", "fract", "0300", "0300 0000001", "+92 300"]) assert.equal(inSearch(listed("a"), text), true, text);
    for (const text of ["sara", "0311", "30", "topic 300"]) assert.equal(inSearch(listed("a"), text), false, text);
  });
  await check("list: a child appears once, and nothing that waits is folded away", () => {
    const old = listed("old"), draft = listed("draft", { status: "draft", writtenAt: "2026-11-01T05:00:00Z" }), talk = listed("talk", { reply: "talk", writtenAt: "2026-10-01T05:00:00Z" });
    const last = listed("last", { writtenAt: "2026-12-09T05:00:00Z" }), other = listed("other", { studentId: "s2" });
    const groups = byStudent<ReturnType<typeof listed>>([old, draft, other, last, talk]).map((g) => [g.studentId, g.shown.map((m) => m.id), g.earlier.map((m) => m.id)]);
    assert.deepEqual(groups, [["s1", ["last", "draft", "talk"], ["old"]], ["s2", ["other"], []]]);
  });
  console.log(`\nAll ${count} checks passed.`);
}

main();
