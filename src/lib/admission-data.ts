import "server-only";
import { createHmac } from "node:crypto";
import type { Admission, AdmissionStatus, CheckedAdmission } from "./admission";
import { showPhone } from "./messages";
import { todayInPakistan } from "./register";
import { createDb } from "./supabase/server";

// Admission forms from the public page. Only the school may read them, so call requireAdmin() first.

const COLUMNS = "id, student_name, gender, date_of_birth, parent_name, parent_relation, parent_phone, class_wanted, previous_school, address, note, status, answer, created_at";
type Row = {
  id: string; student_name: string; gender: string; date_of_birth: string; parent_name: string; parent_relation: string; parent_phone: string;
  class_wanted: string; previous_school: string | null; address: string | null; note: string | null; status: AdmissionStatus; answer: string | null; created_at: string;
};
const DAY_MS = 86_400_000;
const PER_SENDER = 5;    // a family with several children, in one day
const ALL_TOGETHER = 200; // in one day, so nobody can fill the database
const ANSWERED_SHOWN = 30;

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}
const toAdmission = (r: Row): Admission => ({
  id: r.id, date: todayInPakistan(new Date(r.created_at)), status: r.status, answer: r.answer, studentName: r.student_name, gender: r.gender, dateOfBirth: r.date_of_birth,
  classWanted: r.class_wanted, previousSchool: r.previous_school ?? "", parentName: r.parent_name, relation: r.parent_relation, parentPhone: showPhone(r.parent_phone), address: r.address ?? "", note: r.note ?? "",
});

/** "busy" if too many forms came today. address is only kept as a code that cannot be turned back. */
export async function insertAdmission(form: CheckedAdmission, address: string): Promise<"sent" | "busy"> {
  const db = createDb();
  const sender = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(`admission:${address}`).digest("hex").slice(0, 32);
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const [own, all, same] = await Promise.all([
    db.from("admissions").select("id", { count: "exact", head: true }).eq("sender", sender).gte("created_at", since),
    db.from("admissions").select("id", { count: "exact", head: true }).gte("created_at", since),
    db.from("admissions").select("id").eq("status", "pending").eq("parent_phone", form.parentPhone).eq("student_name", form.studentName).limit(1),
  ]);
  check("read the admission forms", own.error ?? all.error ?? same.error);
  if (same.data!.length > 0) return "sent"; // pressed twice
  if ((own.count ?? 0) >= PER_SENDER || (all.count ?? 0) >= ALL_TOGETHER) return "busy";
  const { error } = await db.from("admissions").insert({
    student_name: form.studentName, gender: form.gender, date_of_birth: form.dateOfBirth, parent_name: form.parentName, parent_relation: form.relation, parent_phone: form.parentPhone,
    class_wanted: form.classWanted, previous_school: form.previousSchool || null, address: form.address || null, note: form.note || null, sender,
  });
  check("send the admission form", error);
  return "sent";
}

export async function readAdmissions(): Promise<{ waiting: Admission[]; answered: Admission[] }> {
  const db = createDb();
  const [waiting, answered] = await Promise.all([
    db.from("admissions").select(COLUMNS).eq("status", "pending").order("created_at").overrideTypes<Row[], { merge: false }>(),
    db.from("admissions").select(COLUMNS).neq("status", "pending").order("answered_at", { ascending: false }).limit(ANSWERED_SHOWN).overrideTypes<Row[], { merge: false }>(),
  ]);
  check("read the admission forms", waiting.error ?? answered.error);
  return { waiting: waiting.data!.map(toAdmission), answered: answered.data!.map(toAdmission) };
}

export async function readAdmission(id: string): Promise<Admission | null> {
  const { data, error } = await createDb().from("admissions").select(COLUMNS).eq("id", id).maybeSingle().overrideTypes<Row, { merge: false }>();
  check("read the admission form", error);
  return data && toAdmission(data);
}

export async function countAdmissions(): Promise<number> {
  const { count, error } = await createDb().from("admissions").select("id", { count: "exact", head: true }).eq("status", "pending");
  check("count the admission forms", error);
  return count ?? 0;
}

/** False if somebody already answered it. */
export async function answerAdmission(id: string, status: "accepted" | "declined", answer: string | null): Promise<boolean> {
  const { data, error } = await createDb().from("admissions").update({ status, answer, answered_at: new Date().toISOString() }).eq("id", id).eq("status", "pending").select("id");
  check("save the answer", error);
  return data!.length > 0;
}
