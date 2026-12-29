// Fills the school with made-up classes, sections, students and staff, from the principal to interns.
// Run db/013-positions-and-whatsapp.sql in Supabase first, then: npm run data:school
// Safe to run again: a class that has students, such as the demo class 6-A, is never touched.
// The phone numbers are the sample numbers that the app never sends to. The staff get no known password:
// in the school portal, press "New password" next to a name to log in as that person.

import { randomBytes } from "node:crypto";
import { ABOUT_POSITION, roleOf, type Position } from "../src/lib/positions";
import { USUAL_SUBJECTS, type Subject } from "../src/lib/subjects";
import { clashes, usualDay, type Taught, type Timetable } from "../src/lib/timetable";
import { db, stop } from "./demo-login";

type Person = { key: string; name: string; position: Position; department?: string; responsibilities: string; qualification: string; years: number };
const STAFF: Person[] = [
  { key: "shaheen", name: "Mrs. Shaheen Akhtar", position: "principal", responsibilities: "Leads the school and meets parents", qualification: "MA Education, MEd", years: 22 },
  { key: "tariq", name: "Mr. Tariq Mehmood", position: "vice_principal", responsibilities: "Timetable, discipline and staff leave", qualification: "MSc Physics, BEd", years: 17 },
  { key: "nadia", name: "Dr. Nadia Rauf", position: "hod", department: "Sciences", responsibilities: "Science lab and exam papers", qualification: "PhD Chemistry", years: 14 },
  { key: "imran", name: "Sir Imran Qureshi", position: "hod", department: "Mathematics", responsibilities: "Maths papers and extra classes", qualification: "MSc Mathematics", years: 12 },
  { key: "farah", name: "Miss Farah Naz", position: "hod", department: "Languages", responsibilities: "English and Urdu, debates", qualification: "MA English, BEd", years: 11 },
  { key: "kamran", name: "Sir Kamran Ali", position: "senior_teacher", responsibilities: "Exams and result cards", qualification: "MA Urdu, BEd", years: 10 },
  { key: "rabia", name: "Miss Rabia Anwar", position: "senior_teacher", responsibilities: "Library and reading hour", qualification: "MA English", years: 9 },
  { key: "usman", name: "Sir Usman Ghani", position: "teacher", responsibilities: "Sports", qualification: "BSc, BEd", years: 6 },
  { key: "sadia", name: "Miss Sadia Noor", position: "teacher", responsibilities: "Morning assembly", qualification: "MA Urdu", years: 5 },
  { key: "hira", name: "Miss Hira Saleem", position: "junior_teacher", responsibilities: "Art and class displays", qualification: "BA, BEd", years: 2 },
  { key: "adeel", name: "Sir Adeel Khan", position: "junior_teacher", responsibilities: "Computer room", qualification: "BS Mathematics", years: 2 },
  { key: "zoya", name: "Miss Zoya Malik", position: "intern", responsibilities: "Helps in the science lab", qualification: "BS Biology, final year", years: 0 },
  { key: "hamza", name: "Sir Hamza Iqbal", position: "intern", responsibilities: "Helps with sports and science", qualification: "BS Physics, final year", years: 0 },
];

const CLASSES: { name: string; room: string; students: number; level: number; leader: string; teach: Partial<Record<Subject, string>> }[] = [
  { name: "Class 5-A", room: "Room 1", students: 18, level: 74, leader: "sadia", teach: { Maths: "adeel", English: "hira", Urdu: "sadia", Science: "zoya" } },
  { name: "Class 5-B", room: "Room 2", students: 16, level: 66, leader: "hira", teach: { Maths: "adeel", English: "hira", Urdu: "sadia", Science: "zoya" } },
  { name: "Class 6-B", room: "Room 4", students: 19, level: 62, leader: "rabia", teach: { Maths: "usman", English: "rabia", Urdu: "sadia", Science: "hamza" } },
  { name: "Class 7-A", room: "Room 5", students: 20, level: 77, leader: "kamran", teach: { Maths: "imran", English: "farah", Urdu: "kamran", Science: "nadia" } },
  { name: "Class 7-B", room: "Room 6", students: 17, level: 69, leader: "usman", teach: { Maths: "imran", English: "rabia", Urdu: "kamran", Science: "usman" } },
  { name: "Class 8-A", room: "Room 7", students: 15, level: 80, leader: "nadia", teach: { Maths: "imran", English: "farah", Urdu: "kamran", Science: "nadia" } },
  { name: "Class 8-B", room: "Room 8", students: 14, level: 64, leader: "adeel", teach: { Maths: "imran", English: "farah", Urdu: "kamran", Science: "nadia" } },
];

const TOPICS: Record<string, string[]> = {
  Maths: ["Fractions", "Decimals", "Geometry", "Percentages"],
  English: ["Tenses", "Comprehension", "Essay writing", "Vocabulary"],
  Urdu: ["Grammar", "Comprehension", "Letter writing", "Poetry"],
  Science: ["Plants", "Electricity", "Human body", "Matter"],
};
const BOYS = ["Ahmad", "Hassan", "Zain", "Saad", "Talha", "Ibrahim", "Daniyal", "Rayyan", "Fahad", "Arham", "Moiz", "Shayan", "Taha", "Umer", "Yahya"];
const GIRLS = ["Fatima", "Ayesha", "Zara", "Hafsa", "Iman", "Laiba", "Noor", "Mahnoor", "Areeba", "Khadija", "Sana", "Eman", "Rida", "Aleena", "Hoorain"];
const FAMILIES = ["Khan", "Malik", "Butt", "Sheikh", "Chaudhry", "Siddiqui", "Abbasi", "Raja", "Mirza", "Awan", "Bhatti", "Javed"];
const FATHERS = ["Khalid", "Nasir", "Shahid", "Waqar", "Asif", "Zahid", "Naveed", "Rashid", "Amjad", "Sajid"];

/** The same made-up school every time. */
let seed = 20261229;
function random() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

function check(step: string, error: { message: string } | null) {
  if (error) stop(`Could not ${step}: ${error.message}`);
}

/** Monday to Saturday, the newest last. Today is left out, so a teacher can still take it. */
function schoolDays(count: number): string[] {
  const days: string[] = [];
  const day = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })}T00:00:00Z`);
  while (days.length < count) {
    day.setUTCDate(day.getUTCDate() - 1);
    if (day.getUTCDay() !== 0) days.unshift(day.toISOString().slice(0, 10));
  }
  return days;
}

/** Fills the week so that no teacher is in two classes at once. */
function makeTimetables(ids: Map<string, string>): Map<string, Timetable> {
  const made = new Map<string, Timetable>(CLASSES.map((c) => [c.name, usualDay()]));
  const used = new Map<string, number>();
  for (let day = 0; day < 6; day++) {
    usualDay().forEach((period, p) => {
      if (period.isBreak) return;
      const busy = new Set<string>();
      for (const c of CLASSES) {
        const today = made.get(c.name)!.map((x) => x.subjects[day]);
        const times = (s: Subject) => used.get(`${c.name}|${s}`) ?? 0;
        const [subject] = USUAL_SUBJECTS.filter((s) => !busy.has(c.teach[s]!) && today.filter((t) => t === s).length < 2).sort((a, b) => times(a) - times(b));
        if (!subject) continue; // a free period
        busy.add(c.teach[subject]!);
        used.set(`${c.name}|${subject}`, times(subject) + 1);
        made.get(c.name)![p].subjects[day] = subject;
      }
    });
  }
  const taught = CLASSES.map((c): Taught => ({ name: c.name, timetable: made.get(c.name)!, subjects: Object.fromEntries(USUAL_SUBJECTS.map((s) => [s, ids.get(c.teach[s]!)!])) }));
  if (taught.some((c) => clashes(c, taught.filter((o) => o !== c)).length > 0)) stop("The timetables clash. Nothing was saved in the classes.");
  return made;
}

async function addStaff(): Promise<Map<string, string>> {
  const { data: list, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  check("read the accounts", error);
  const ids = new Map<string, string>();
  for (const [i, p] of STAFF.entries()) {
    const email = `${p.key}@ilmbridge.example`;
    let id = list!.users.find((u) => u.email === email)?.id;
    if (!id) {
      const made = await db.auth.admin.createUser({ email, password: randomBytes(12).toString("base64url"), email_confirm: true, app_metadata: { first_password: true } });
      check(`make the account of ${p.name}`, made.error);
      id = made.data.user!.id;
    }
    ids.set(p.key, id);
    // Only new people are written, so changes made in the school portal stay.
    const saved = await db.from("staff").upsert({
      user_id: id, name: p.name, email, role: roleOf(p.position), active: true, position: p.position, department: p.department ?? null, responsibilities: p.responsibilities,
      phone: `92300000${2001 + i}`, qualification: p.qualification, experience_years: p.years,
    }, { ignoreDuplicates: true });
    check(`save ${p.name}`, saved.error);
  }
  return ids;
}

async function addClass(c: (typeof CLASSES)[number], ids: Map<string, string>, timetable: Timetable, firstPhone: number): Promise<string> {
  const known = await db.from("classes").select("id, teacher_id, students(count)").eq("name", c.name).maybeSingle();
  check(`read ${c.name}`, known.error);
  if (known.data && (known.data.students as unknown as { count: number }[])[0].count > 0) return `${c.name}: has students already, left as it is`;

  const leader = STAFF.find((p) => p.key === c.leader)!;
  if (!ABOUT_POSITION[leader.position].canLead) stop(`${leader.name} cannot lead a class.`);
  const row = { name: c.name, room: c.room, teacher_id: ids.get(c.leader), teacher_name: leader.name, subjects: USUAL_SUBJECTS, timetable };
  const saved = known.data
    ? await db.from("classes").update(row).eq("id", known.data.id).select("id").single()
    : await db.from("classes").insert(row).select("id").single();
  check(`save ${c.name}`, saved.error);
  const classId = saved.data!.id as string;
  check(`save the teachers of ${c.name}`, (await db.from("class_subjects").upsert(USUAL_SUBJECTS.map((subject) => ({ class_id: classId, subject, teacher_id: ids.get(c.teach[subject]!) })))).error);

  const names = new Set<string>();
  const people = Array.from({ length: c.students }, (_, i) => {
    const girl = random() < 0.5;
    const family = pick(FAMILIES);
    let name = "";
    do name = `${pick(girl ? GIRLS : BOYS)} ${family}`; while (names.has(name) && names.size < 150);
    names.add(name);
    return {
      class_id: classId, roll_no: i + 1, name, gender: girl ? "girl" : "boy", parent_name: `${pick(FATHERS)} ${family}`, parent_relation: "father",
      parent_phone: `92300000${firstPhone + i}`, preferred_language: random() < 0.75 ? "ur" : "en",
    };
  });
  const students = await db.from("students").insert(people).select("id, roll_no");
  check(`save the students of ${c.name}`, students.error);

  const days = schoolDays(25);
  const quizDays = days.filter((_, i) => i % 6 === 2); // one round of quizzes a week
  const quizzes = await db.from("assessments").insert(
    USUAL_SUBJECTS.flatMap((subject) => quizDays.map((date, i) => ({ class_id: classId, subject, topic: TOPICS[subject][i % TOPICS[subject].length], title: `Quiz ${i + 1}`, total_marks: 10, date }))),
  ).select("id, subject, topic");
  check(`save the quizzes of ${c.name}`, quizzes.error);

  const marks: object[] = [];
  const attendance: object[] = [];
  for (const s of students.data!) {
    const level = c.level + (random() - 0.5) * 34;
    const comes = random() < 0.12 ? 0.68 : 0.9 + random() * 0.09;
    const hard = random() < 0.3 ? pick(quizzes.data!) : null; // a topic this student finds hard
    for (const q of quizzes.data!) {
      const isHard = hard?.subject === q.subject && hard?.topic === q.topic;
      const percent = between(10, isHard ? 25 + random() * 20 : level + (random() - 0.5) * 24, 100);
      marks.push({ assessment_id: q.id, student_id: s.id, obtained: Math.round(percent / 10) });
    }
    for (const date of days) attendance.push({ student_id: s.id, date, status: random() < comes ? "present" : random() < 0.75 ? "absent" : "leave" });
  }
  check(`save the marks of ${c.name}`, (await db.from("marks").insert(marks)).error);
  check(`save the attendance of ${c.name}`, (await db.from("attendance").insert(attendance)).error);
  return `${c.name}: ${people.length} students, ${quizzes.data!.length} quizzes, led by ${leader.name}`;
}

async function main() {
  const { error } = await db.from("staff").select("position").limit(1);
  if (error) stop(`Run db/013-positions-and-whatsapp.sql in Supabase first. (${error.message})`);
  const ids = await addStaff();
  console.log(`${ids.size} staff are ready.`);
  const timetables = makeTimetables(ids);
  let phone = 3001;
  for (const c of CLASSES) {
    console.log(await addClass(c, ids, timetables.get(c.name)!, phone));
    phone += c.students;
  }
}

main();
