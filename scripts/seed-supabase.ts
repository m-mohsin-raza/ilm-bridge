// Loads data/sample/class.json into Supabase.
// Needs .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY,
// and the tables from db/schema.sql already created.
// Run: npm run data:seed   (safe to re-run: it replaces the sample class)

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

config({ path: path.join(process.cwd(), ".env.local") });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

interface ClassFile {
  class: { name: string; teacher_name: string };
  students: { roll_no: number; name: string; parent_name: string; parent_phone: string; preferred_language: "ur" | "en" }[];
  assessments: { key: string; subject: string; topic: string; title: string; total: number; date: string }[];
  attendance: { roll_no: number; date: string; status: "present" | "absent" | "leave" }[];
  marks: { assessment_key: string; roll_no: number; obtained: number }[];
}

const data: ClassFile = JSON.parse(readFileSync(path.join(process.cwd(), "data", "sample", "class.json"), "utf8"));
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

function fail(step: string, error: { message: string } | null): never {
  console.error(`Failed at ${step}: ${error?.message ?? "unknown error"}`);
  process.exit(1);
}

async function insertInChunks(table: string, rows: object[], size = 500) {
  for (let i = 0; i < rows.length; i += size) {
    const { error } = await db.from(table).insert(rows.slice(i, i + size));
    if (error) fail(`insert ${table}`, error);
  }
}

async function main() {
  // Replace any previous copy of the sample class (cascades to students, marks, etc.)
  const { error: delErr } = await db.from("classes").delete().eq("name", data.class.name);
  if (delErr) fail("delete old class", delErr);

  const { data: cls, error: clsErr } = await db.from("classes").insert(data.class).select("id").single();
  if (clsErr || !cls) fail("insert class", clsErr);

  const { data: studentRows, error: stErr } = await db
    .from("students")
    .insert(
      data.students.map((s) => ({
        class_id: cls.id,
        roll_no: s.roll_no,
        name: s.name,
        parent_name: s.parent_name,
        parent_phone: s.parent_phone,
        preferred_language: s.preferred_language,
      })),
    )
    .select("id, roll_no");
  if (stErr || !studentRows) fail("insert students", stErr);
  const studentId = new Map(studentRows.map((s) => [s.roll_no as number, s.id as string]));

  const { data: asmRows, error: asmErr } = await db
    .from("assessments")
    .insert(
      data.assessments.map((a) => ({
        class_id: cls.id,
        subject: a.subject,
        topic: a.topic,
        title: a.title,
        total_marks: a.total,
        date: a.date,
      })),
    )
    .select("id, subject, title");
  if (asmErr || !asmRows) fail("insert assessments", asmErr);
  // Inserted rows come back in the same order as sent.
  const assessmentId = new Map(data.assessments.map((a, i) => [a.key, asmRows[i].id as string]));

  await insertInChunks(
    "attendance",
    data.attendance.map((a) => ({ student_id: studentId.get(a.roll_no), date: a.date, status: a.status })),
  );
  await insertInChunks(
    "marks",
    data.marks.map((m) => ({
      assessment_id: assessmentId.get(m.assessment_key),
      student_id: studentId.get(m.roll_no),
      obtained: m.obtained,
    })),
  );

  console.log(
    `Seeded ${data.class.name}: ${studentRows.length} students, ${asmRows.length} assessments, ` +
      `${data.attendance.length} attendance rows, ${data.marks.length} marks.`,
  );
  console.log("The class was replaced, so link the teacher again: npm run teacher:create");
}

main();
