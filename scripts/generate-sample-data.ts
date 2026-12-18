// Generates a made-up class for demos: 20 students, ~5 weeks of attendance,
// and topic-wise quiz marks. No real people. Same output every run (seeded).
// Run: npm run data:generate
// Output: data/sample/*.csv (open in Excel / Google Sheets) and data/sample/class.json (used by the seed script)

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import Papa from "papaparse";

// ---------- deterministic random ----------
let seed = 20261218;
function rand(): number {
  // mulberry32
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// ---------- class and students ----------
export const CLASS_NAME = "Class 6-A";
export const TEACHER_NAME = "Miss Ayesha";

type Profile = "normal" | "weak_fractions" | "weak_tenses" | "at_risk" | "improver" | "topper";

interface StudentSeed {
  name: string;
  parent: string;
  lang: "ur" | "en";
  profile: Profile;
}

// Profiles create patterns the AI should find in the demo.
const STUDENTS: StudentSeed[] = [
  { name: "Ali Hassan", parent: "Hassan Raza", lang: "ur", profile: "weak_fractions" },
  { name: "Fatima Noor", parent: "Noor Ahmed", lang: "ur", profile: "topper" },
  { name: "Ahmed Bilal", parent: "Bilal Khan", lang: "ur", profile: "at_risk" },
  { name: "Ayesha Siddiqui", parent: "Kamran Siddiqui", lang: "en", profile: "normal" },
  { name: "Hamza Tariq", parent: "Tariq Mehmood", lang: "ur", profile: "weak_tenses" },
  { name: "Zainab Akhtar", parent: "Akhtar Hussain", lang: "ur", profile: "improver" },
  { name: "Usman Ghani", parent: "Abdul Ghani", lang: "ur", profile: "normal" },
  { name: "Maryam Iqbal", parent: "Iqbal Javed", lang: "en", profile: "normal" },
  { name: "Saad Qureshi", parent: "Faisal Qureshi", lang: "ur", profile: "weak_fractions" },
  { name: "Hira Shahid", parent: "Shahid Latif", lang: "ur", profile: "normal" },
  { name: "Bilal Ashraf", parent: "Ashraf Ali", lang: "ur", profile: "normal" },
  { name: "Mahnoor Abbasi", parent: "Imran Abbasi", lang: "en", profile: "topper" },
  { name: "Daniyal Malik", parent: "Naveed Malik", lang: "ur", profile: "weak_tenses" },
  { name: "Areeba Sheikh", parent: "Waseem Sheikh", lang: "ur", profile: "normal" },
  { name: "Huzaifa Rana", parent: "Asif Rana", lang: "ur", profile: "normal" },
  { name: "Sana Javed", parent: "Javed Iqbal", lang: "ur", profile: "normal" },
  { name: "Hassan Mirza", parent: "Adnan Mirza", lang: "en", profile: "normal" },
  { name: "Iqra Butt", parent: "Shahzad Butt", lang: "ur", profile: "improver" },
  { name: "Zaid Chaudhry", parent: "Rizwan Chaudhry", lang: "ur", profile: "normal" },
  { name: "Laiba Farooq", parent: "Umar Farooq", lang: "ur", profile: "normal" },
];

// Clearly fake numbers: 92 300 0000 0XX. Replace with test numbers that your team owns for the demo.
const fakePhone = (i: number) => `9230000000${String(i + 1).padStart(2, "0")}`;

// ---------- school days ----------
function schoolDays(from: string, to: string): string[] {
  const days: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end) {
    const wd = d.getUTCDay(); // 0 Sun, 6 Sat
    if (wd !== 0 && wd !== 6) days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}
const DAYS = schoolDays("2026-11-16", "2026-12-18");

// ---------- assessments (topic-wise) ----------
interface AssessmentSeed {
  key: string;
  subject: string;
  topic: string;
  title: string;
  total: number;
  date: string;
}
const ASSESSMENTS: AssessmentSeed[] = [
  { key: "A1", subject: "Maths", topic: "Fractions", title: "Quiz 1", total: 10, date: "2026-11-20" },
  { key: "A2", subject: "English", topic: "Tenses", title: "Quiz 1", total: 10, date: "2026-11-23" },
  { key: "A3", subject: "Science", topic: "Plants", title: "Quiz 1", total: 10, date: "2026-11-25" },
  { key: "A4", subject: "Maths", topic: "Decimals", title: "Quiz 2", total: 10, date: "2026-11-27" },
  { key: "A5", subject: "Urdu", topic: "Grammar", title: "Quiz 1", total: 10, date: "2026-12-01" },
  { key: "A6", subject: "English", topic: "Comprehension", title: "Quiz 2", total: 10, date: "2026-12-03" },
  { key: "A7", subject: "Maths", topic: "Fractions", title: "Quiz 3", total: 10, date: "2026-12-07" },
  { key: "A8", subject: "Science", topic: "Matter", title: "Quiz 2", total: 10, date: "2026-12-09" },
  { key: "A9", subject: "English", topic: "Tenses", title: "Quiz 3", total: 10, date: "2026-12-11" },
  { key: "A10", subject: "Maths", topic: "Geometry", title: "Quiz 4", total: 10, date: "2026-12-15" },
  { key: "A11", subject: "Urdu", topic: "Comprehension", title: "Quiz 2", total: 10, date: "2026-12-17" },
];

// Expected score (0..1) for a profile on an assessment, before noise.
function expected(profile: Profile, a: AssessmentSeed, index: number): number {
  const progress = index / (ASSESSMENTS.length - 1); // 0 at first quiz, 1 at last
  switch (profile) {
    case "topper":
      return 0.92;
    case "weak_fractions":
      return a.topic === "Fractions" ? 0.35 : 0.72;
    case "weak_tenses":
      return a.topic === "Tenses" ? 0.35 : 0.72;
    case "at_risk":
      return 0.75 - 0.4 * progress; // falling steadily
    case "improver":
      return 0.5 + 0.35 * progress; // rising steadily
    default:
      return 0.7;
  }
}

// Absence probability per day for a profile; at-risk student misses more in recent weeks.
function absentChance(profile: Profile, dayIndex: number): number {
  if (profile === "at_risk") return dayIndex > DAYS.length * 0.5 ? 0.4 : 0.1;
  if (profile === "topper") return 0.02;
  return 0.06;
}

// ---------- build ----------
const students = STUDENTS.map((s, i) => ({
  roll_no: i + 1,
  name: s.name,
  parent_name: s.parent,
  parent_phone: fakePhone(i),
  preferred_language: s.lang,
  profile: s.profile, // for the team's reference only; not stored in the database
}));

const attendance: { roll_no: number; date: string; status: "present" | "absent" | "leave" }[] = [];
students.forEach((s, si) => {
  DAYS.forEach((date, di) => {
    const r = rand();
    const p = absentChance(STUDENTS[si].profile, di);
    const status = r < p ? (rand() < 0.2 ? "leave" : "absent") : "present";
    attendance.push({ roll_no: s.roll_no, date, status });
  });
});
// Demo hook: make the most recent school day an absence for Ali and Ahmed.
const lastDay = DAYS[DAYS.length - 1];
for (const roll of [1, 3]) {
  const rec = attendance.find((a) => a.roll_no === roll && a.date === lastDay);
  if (rec) rec.status = "absent";
}

const marks: { assessment_key: string; roll_no: number; obtained: number }[] = [];
ASSESSMENTS.forEach((a, ai) => {
  students.forEach((s, si) => {
    const base = expected(STUDENTS[si].profile, a, ai);
    const noisy = clamp(base + (rand() - 0.5) * 0.2, 0, 1);
    marks.push({ assessment_key: a.key, roll_no: s.roll_no, obtained: Math.round(noisy * a.total) });
  });
});

// ---------- write ----------
const outDir = path.join(process.cwd(), "data", "sample");
mkdirSync(outDir, { recursive: true });

writeFileSync(path.join(outDir, "students.csv"), Papa.unparse(students));
writeFileSync(path.join(outDir, "attendance.csv"), Papa.unparse(attendance));
writeFileSync(
  path.join(outDir, "assessments.csv"),
  Papa.unparse(ASSESSMENTS.map(({ key, subject, topic, title, total, date }) => ({ key, subject, topic, title, total_marks: total, date }))),
);
writeFileSync(path.join(outDir, "marks.csv"), Papa.unparse(marks));
writeFileSync(
  path.join(outDir, "class.json"),
  JSON.stringify(
    { class: { name: CLASS_NAME, teacher_name: TEACHER_NAME }, students, assessments: ASSESSMENTS, attendance, marks },
    null,
    2,
  ),
);

// Short summary so the patterns can be checked at a glance.
const pct = (roll: number, topic?: string) => {
  const rows = marks.filter(
    (m) => m.roll_no === roll && (!topic || ASSESSMENTS.find((a) => a.key === m.assessment_key)!.topic === topic),
  );
  const got = rows.reduce((t, m) => t + m.obtained, 0);
  const tot = rows.reduce((t, m) => t + ASSESSMENTS.find((a) => a.key === m.assessment_key)!.total, 0);
  return Math.round((got / tot) * 100);
};
const absences = (roll: number) => attendance.filter((a) => a.roll_no === roll && a.status !== "present").length;

console.log(`${CLASS_NAME}: ${students.length} students, ${DAYS.length} school days, ${ASSESSMENTS.length} quizzes`);
console.log("roll | name | profile | overall % | fractions % | tenses % | days missed");
for (const s of students) {
  console.log(
    [s.roll_no, s.name, s.profile, pct(s.roll_no), pct(s.roll_no, "Fractions"), pct(s.roll_no, "Tenses"), absences(s.roll_no)].join(" | "),
  );
}
console.log(`Saved to ${outDir}`);
