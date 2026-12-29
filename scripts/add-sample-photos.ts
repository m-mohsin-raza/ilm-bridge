// Gives the made-up staff drawn pictures, and fills an empty academic calendar with a sample year.
// The pictures are drawings, not photos of real people.
// Run db/014-requests-calendar-photos.sql and db/015-activity-and-calendar.sql in Supabase first, then: npm run data:photos
// Safe to run again: a person who has a photo, and a calendar with anything in it, are never touched.

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PHOTO_BUCKET } from "../src/lib/staff-photo";
import { db, stop } from "./demo-login";

type Look = { scarf?: string; hair?: string; beard?: boolean; glasses?: boolean; clothes: string; back: string; skin: string };
const LIGHT = "#e8b98f", MIDDLE = "#d49e72", DARK = "#b97f56";
const LOOKS: Record<string, Look> = {
  "Miss Ayesha": { scarf: "#1957d2", clothes: "#0c2d6f", back: "#ffeed3", skin: LIGHT },
  "Mrs. Shaheen Akhtar": { scarf: "#8d5406", clothes: "#5c3a0a", back: "#e1f7e7", skin: LIGHT, glasses: true },
  "Mr. Tariq Mehmood": { hair: "#6b6f76", beard: true, clothes: "#0c2d6f", back: "#e6efff", skin: MIDDLE, glasses: true },
  "Dr. Nadia Rauf": { scarf: "#1b683e", clothes: "#ffffff", back: "#e6efff", skin: MIDDLE, glasses: true },
  "Sir Imran Qureshi": { hair: "#2a2320", clothes: "#1b683e", back: "#ffeed3", skin: MIDDLE, glasses: true },
  "Miss Farah Naz": { hair: "#3a2418", scarf: "#b02a2d", clothes: "#7d1c1f", back: "#feebe9", skin: LIGHT },
  "Sir Kamran Ali": { hair: "#1d1a19", beard: true, clothes: "#586478", back: "#e1f7e7", skin: DARK },
  "Miss Rabia Anwar": { scarf: "#e9b45c", clothes: "#8d5406", back: "#e6efff", skin: MIDDLE },
  "Sir Usman Ghani": { hair: "#241d1a", clothes: "#1957d2", back: "#ffeed3", skin: MIDDLE },
  "Miss Sadia Noor": { scarf: "#0c2d6f", clothes: "#1957d2", back: "#e1f7e7", skin: DARK },
  "Miss Hira Saleem": { scarf: "#d77a86", clothes: "#b02a2d", back: "#e6efff", skin: LIGHT },
  "Sir Adeel Khan": { hair: "#2d211a", beard: true, clothes: "#8d5406", back: "#e6efff", skin: LIGHT },
  "Miss Zoya Malik": { scarf: "#7fbf98", clothes: "#1b683e", back: "#ffeed3", skin: LIGHT, glasses: true },
  "Sir Hamza Iqbal": { hair: "#1c1817", clothes: "#b02a2d", back: "#e1f7e7", skin: DARK },
};

function draw({ scarf, hair = "#2a2320", beard, glasses, clothes, back, skin }: Look): string {
  const head = scarf
    ? `<path d="M88 150c0-60 30-92 72-92s72 32 72 92c0 44 8 74 18 96H70c10-22 18-52 18-96Z" fill="${scarf}"/><ellipse cx="160" cy="150" rx="46" ry="58" fill="${skin}"/><path d="M112 140c4-38 22-56 48-56s44 18 48 56c-10-26-26-38-48-38s-38 12-48 38Z" fill="${scarf}"/><path d="M112 186c14 34 82 34 96 0 10 30 14 44 10 62H102c-4-18 0-32 10-62Z" fill="${scarf}"/>`
    : `<rect x="138" y="186" width="44" height="50" rx="18" fill="${skin}"/><ellipse cx="112" cy="150" rx="9" ry="14" fill="${skin}"/><ellipse cx="208" cy="150" rx="9" ry="14" fill="${skin}"/><ellipse cx="160" cy="146" rx="48" ry="60" fill="${skin}"/><path d="M108 142c-6-52 20-76 54-76s58 22 50 76c-6-22-14-34-24-40-20 8-44 8-62 0-8 8-14 20-18 40Z" fill="${hair}"/>${beard ? `<path d="M112 152c2 40 20 62 48 62s46-22 48-62c-8 18-18 24-30 24-10-6-26-6-36 0-12 0-22-6-30-24Z" fill="${hair}"/>` : ""}`;
  const face = `<circle cx="142" cy="146" r="5" fill="#241d1a"/><circle cx="178" cy="146" r="5" fill="#241d1a"/><path d="M132 131q10-6 19 0M169 131q9-6 19 0" stroke="#241d1a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M160 150v14" stroke="#00000022" stroke-width="4" stroke-linecap="round"/><path d="M146 179q14 11 28 0" stroke="#8c3b35" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  const frame = glasses ? `<g fill="none" stroke="#131f35" stroke-width="3.5"><circle cx="142" cy="147" r="14"/><circle cx="178" cy="147" r="14"/><path d="M156 146h8"/></g>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><rect width="320" height="320" fill="${back}"/><path d="M40 320c0-62 44-90 120-90s120 28 120 90Z" fill="${clothes}"/>${head}${face}${frame}</svg>`;
}

// A sample school year. The public holidays with a fixed date are real, the other days are made up.
const CALENDAR = [
  ["Winter holidays", "holiday", "2026-12-24", "2027-01-03", ""],
  ["Classes start again", "term", "2027-01-04", "2027-01-04", ""],
  ["Parents' meeting", "meeting", "2027-01-16", "2027-01-16", "Class teachers show the results to parents, 9:00 to 12:00."],
  ["Mid-term exams", "exam", "2027-01-25", "2027-01-30", "No other classes on these days."],
  ["Kashmir Day", "holiday", "2027-02-05", "2027-02-05", ""],
  ["Science exhibition", "event", "2027-02-18", "2027-02-18", "Classes 6 to 8 show their projects."],
  ["Annual exams", "exam", "2027-03-08", "2027-03-18", ""],
  ["Pakistan Day", "holiday", "2027-03-23", "2027-03-23", ""],
  ["Result day", "event", "2027-03-31", "2027-03-31", ""],
  ["New school year starts", "term", "2027-04-05", "2027-04-05", ""],
].map(([title, kind, starts_on, ends_on, note]) => ({ title, kind, starts_on, ends_on, note: note || null, for_parents: kind !== "meeting" || /parent/i.test(title) }));

function check(step: string, error: { message: string } | null) {
  if (error) stop(`Could not ${step}: ${error.message}`);
}

async function main() {
  const { data: staff, error } = await db.from("staff").select("user_id, name").in("name", Object.keys(LOOKS)).is("photo_path", null);
  if (error) stop(`Run db/014-requests-calendar-photos.sql in Supabase first. (${error.message})`);
  for (const person of staff) {
    const path = `${randomUUID()}.jpg`;
    const picture = await sharp(Buffer.from(draw(LOOKS[person.name]))).jpeg({ quality: 88 }).toBuffer();
    check("save a picture", (await db.storage.from(PHOTO_BUCKET).upload(path, picture, { contentType: "image/jpeg", cacheControl: "31536000" })).error);
    check("save a picture", (await db.from("staff").update({ photo_path: path }).eq("user_id", person.user_id)).error);
  }
  console.log(`${staff.length} staff got a picture.`);

  const { count, error: countError } = await db.from("calendar_events").select("id", { count: "exact", head: true });
  check("read the calendar", countError);
  if (count) return console.log("The calendar already has days in it, so it was left alone.");
  check("fill the calendar", (await db.from("calendar_events").insert(CALENDAR)).error);
  console.log(`${CALENDAR.length} days are in the academic calendar.`);
}

main();
