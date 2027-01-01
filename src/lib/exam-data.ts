import "server-only";
import type { Teacher } from "./auth";
import { examResult, type CheckedExam, type CheckedPaper, type Exam, type ExamMark, type ExamResult, type Paper, type SchoolExam } from "./exams";
import { readRemarks } from "./remark-data";
import type { Remark } from "./remarks";
import { readClassList } from "./scan-data";
import type { SchoolResult } from "./school";
import { readSchoolDetails } from "./school-details-data";
import { createDb } from "./supabase/server";
import { SUBJECTS, type Subject } from "./subjects";

// Nothing here checks the login, so call requireAdmin(), requireTeacher() or parentAccess() first.

const EXAM = "id, name, starts_on, ends_on, dates_out, results_out";
const PAPER = "id, class_id, subject, date, starts_at, total_marks";
type ExamRow = { id: string; name: string; starts_on: string; ends_on: string; dates_out: boolean; results_out: boolean };
type PaperRow = { id: string; class_id: string; subject: Subject; date: string; starts_at: string | null; total_marks: number };
type MarkRow = { student_id: string; obtained: number | null; absent: boolean };

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`Could not ${step}: ${error.message}`);
}
const toExam = (e: ExamRow): Exam => ({ id: e.id, name: e.name, from: e.starts_on, to: e.ends_on, datesOut: e.dates_out, resultsOut: e.results_out });
const toPaper = (p: PaperRow): Paper => ({ id: p.id, classId: p.class_id, subject: p.subject, date: p.date, start: p.starts_at ?? "", total: Number(p.total_marks) });
const toMark = (m: MarkRow): ExamMark => ({ obtained: m.obtained === null ? null : Number(m.obtained), absent: m.absent });
const byDate = (a: Paper, b: Paper) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
const GONE = { ok: false, error: "This is no longer here. Open the page again." } as const;
const CLOSED = { ok: false, error: "The results are already shown to parents. Hide them first to change something." } as const;

/** Newest first. */
export async function readExams(id?: string): Promise<SchoolExam[]> {
  let query = createDb().from("exams").select(`${EXAM}, exam_papers(${PAPER}, exam_marks(count))`).order("starts_on", { ascending: false });
  if (id) query = query.eq("id", id);
  const { data, error } = await query.overrideTypes<(ExamRow & { exam_papers: (PaperRow & { exam_marks: { count: number }[] })[] })[], { merge: false }>();
  check("read the exams", error);
  return data!.map((e) => ({ ...toExam(e), papers: e.exam_papers.map((p) => ({ ...toPaper(p), marked: p.exam_marks[0]?.count ?? 0 })).sort(byDate) }));
}

/** Adds an exam, or changes its name and days. */
export async function saveExam(id: string | null, form: CheckedExam): Promise<SchoolResult<{ id: string }>> {
  const db = createDb();
  if (id) {
    const papers = await db.from("exam_papers").select("date").eq("exam_id", id);
    check("read the date sheet", papers.error);
    if (papers.data!.some((p) => p.date < form.from || p.date > form.to)) return { ok: false, error: "A paper is outside these days. Change the date sheet first." };
  }
  const row = { name: form.name, starts_on: form.from, ends_on: form.to };
  const { data, error } = await (id ? db.from("exams").update(row).eq("id", id) : db.from("exams").insert(row)).select("id");
  check("save the exam", error);
  return data!.length > 0 ? { ok: true, id: data![0].id } : GONE;
}

export async function saveExamFlag(id: string, flag: "dates_out" | "results_out", on: boolean): Promise<SchoolResult> {
  const { data, error } = await createDb().from("exams").update({ [flag]: on }).eq("id", id).select("id");
  check("save the exam", error);
  return data!.length > 0 ? { ok: true } : GONE;
}

export async function removeExam(id: string): Promise<void> {
  check("delete the exam", (await createDb().from("exams").delete().eq("id", id)).error);
}

/** The same date sheet for one or more classes. Papers that already have marks are never lost. */
export async function saveDateSheet(exam: SchoolExam, classIds: string[], papers: CheckedPaper[]): Promise<SchoolResult> {
  if (exam.resultsOut) return CLOSED;
  const db = createDb();
  const old = exam.papers.filter((p) => classIds.includes(p.classId));
  const removed = old.filter((p) => !papers.some((n) => n.subject === p.subject));
  const withMarks = removed.find((p) => p.marked > 0);
  if (withMarks) return { ok: false, error: `${withMarks.subject} already has marks, so it cannot leave the date sheet.` };
  const lower = old.filter((p) => p.marked > 0 && papers.some((n) => n.subject === p.subject && n.total < p.total));
  if (lower.length > 0) {
    const marks = await db.from("exam_marks").select("paper_id, obtained").in("paper_id", lower.map((p) => p.id)).not("obtained", "is", null);
    check("read the marks", marks.error);
    const high = lower.find((p) => marks.data!.some((m) => m.paper_id === p.id && Number(m.obtained) > papers.find((n) => n.subject === p.subject)!.total));
    if (high) return { ok: false, error: `A student already has a higher mark in ${high.subject} than this total.` };
  }
  if (papers.length > 0) {
    const rows = classIds.flatMap((class_id) => papers.map((p) => ({ exam_id: exam.id, class_id, subject: p.subject, date: p.date, starts_at: p.start || null, total_marks: p.total })));
    check("save the date sheet", (await db.from("exam_papers").upsert(rows, { onConflict: "exam_id,class_id,subject" })).error);
  }
  if (removed.length > 0) check("save the date sheet", (await db.from("exam_papers").delete().in("id", removed.map((p) => p.id))).error);
  return { ok: true };
}

export type MarkPaper = Paper & { marks: Record<string, ExamMark> };
export type TeacherExam = Exam & { papers: MarkPaper[]; remarks: Record<string, string> };

/** Exams of the open class. A subject teacher gets the marks of their own subjects only. */
export async function readTeacherExams(teacher: Teacher): Promise<{ exams: TeacherExam[]; students: { id: string; rollNo: number; name: string }[] }> {
  const [students, found] = await Promise.all([
    readClassList(teacher.classId),
    createDb().from("exams").select(`${EXAM}, exam_papers!inner(${PAPER}, exam_marks(student_id, obtained, absent))`).eq("exam_papers.class_id", teacher.classId).order("starts_on", { ascending: false })
      .overrideTypes<(ExamRow & { exam_papers: (PaperRow & { exam_marks: MarkRow[] })[] })[], { merge: false }>(),
  ]);
  check("read the exams", found.error);
  const ids = students.map((s) => s.studentId);
  const exams = await Promise.all(found.data!.map(async (e): Promise<TeacherExam> => ({
    ...toExam(e),
    papers: e.exam_papers.map((p) => ({ ...toPaper(p), marks: teacher.isClassTeacher || teacher.subjects.includes(p.subject) ? Object.fromEntries(p.exam_marks.map((m) => [m.student_id, toMark(m)])) : {} })).sort(byDate),
    remarks: teacher.isClassTeacher ? Object.fromEntries([...await readRemarks(ids, e.id)].map(([id, r]) => [id, r.body])) : {},
  })));
  return { exams, students: students.map((s) => ({ id: s.studentId, rollNo: s.rollNo, name: s.name })) };
}

/** One paper of this class with the state of its exam, or null. */
export async function readPaper(classId: string, id: string): Promise<(Paper & { resultsOut: boolean; examName: string }) | null> {
  const { data, error } = await createDb().from("exam_papers").select(`${PAPER}, exams!inner(name, results_out)`).eq("id", id).eq("class_id", classId).maybeSingle()
    .overrideTypes<PaperRow & { exams: { name: string; results_out: boolean } }, { merge: false }>();
  check("read the paper", error);
  return data && { ...toPaper(data), resultsOut: data.exams.results_out, examName: data.exams.name };
}

/** Saves the marks of the students of the class. Anybody else is left out. */
export async function saveExamMarks(classId: string, paper: { id: string; resultsOut: boolean }, marks: Record<string, ExamMark | null>): Promise<SchoolResult<{ saved: number }>> {
  if (paper.resultsOut) return CLOSED;
  const db = createDb();
  const ids = (await readClassList(classId)).map((s) => s.studentId).filter((id) => id in marks);
  const filled = ids.filter((id) => marks[id]);
  const empty = ids.filter((id) => !marks[id]);
  if (filled.length > 0) check("save the marks", (await db.from("exam_marks").upsert(filled.map((id) => ({ paper_id: paper.id, student_id: id, ...marks[id]! })), { onConflict: "paper_id,student_id" })).error);
  if (empty.length > 0) check("clear the empty marks", (await db.from("exam_marks").delete().eq("paper_id", paper.id).in("student_id", empty)).error);
  return { ok: true, saved: filled.length };
}

export type ExamCard = { id: string; name: string; rollNo: number; parentName: string; admissionNo: string; result: ExamResult; remark: Remark | null };
type CardRow = { id: string; name: string; roll_no: number; parent_name: string | null; admission_no: string | null };

/** Result cards of everyone with a mark in this exam, also if they have moved to another class since then. studentId: only this one. */
export async function readExamCards(examId: string, classId: string, studentId?: string) {
  const db = createDb();
  const [exam, item, papers, school] = await Promise.all([
    db.from("exams").select(EXAM).eq("id", examId).maybeSingle().overrideTypes<ExamRow, { merge: false }>(),
    db.from("classes").select("name, teacher_name").eq("id", classId).maybeSingle(),
    db.from("exam_papers").select(`${PAPER}, exam_marks(student_id, obtained, absent)`).eq("exam_id", examId).eq("class_id", classId).overrideTypes<(PaperRow & { exam_marks: MarkRow[] })[], { merge: false }>(),
    readSchoolDetails(),
  ]);
  check("read the result cards", exam.error ?? item.error ?? papers.error);
  if (!exam.data || !item.data) return null;
  const ids = [...new Set(papers.data!.flatMap((p) => p.exam_marks.map((m) => m.student_id)))].filter((id) => !studentId || id === studentId);
  const [students, remarks] = await Promise.all([
    ids.length === 0 ? { data: [], error: null } : db.from("students").select("id, name, roll_no, parent_name, admission_no").in("id", ids).order("roll_no").overrideTypes<CardRow[], { merge: false }>(),
    readRemarks(ids, examId),
  ]);
  check("read the students", students.error);
  const cards = (students.data as CardRow[]).map((s): ExamCard => ({
    id: s.id, name: s.name, rollNo: s.roll_no, parentName: s.parent_name ?? "", admissionNo: s.admission_no ?? "", remark: remarks.get(s.id) ?? null,
    result: examResult(papers.data!.map((p) => {
      const mark = p.exam_marks.find((m) => m.student_id === s.id);
      return { subject: p.subject, total: Number(p.total_marks), mark: mark ? toMark(mark) : null };
    })),
  }));
  return { school, exam: toExam(exam.data), className: item.data.name as string, teacherName: (item.data.teacher_name as string | null) ?? "", cards };
}
export type ExamCards = NonNullable<Awaited<ReturnType<typeof readExamCards>>>;

export type StudentExam = { id: string; classId: string; name: string; from: string; to: string; result: ExamResult };
/** Exams of one student with results that are out, newest first. Each keeps the class it was written in. */
export async function readStudentExams(studentId: string): Promise<StudentExam[]> {
  const db = createDb();
  const { data, error } = await db.from("exam_marks").select(`student_id, obtained, absent, exam_papers!inner(${PAPER}, exams!inner(${EXAM}))`).eq("student_id", studentId)
    .overrideTypes<(MarkRow & { exam_papers: PaperRow & { exams: ExamRow } })[], { merge: false }>();
  check("read the exam results", error);
  const out = data!.filter((m) => m.exam_papers.exams.results_out);
  const groups = Map.groupBy(out, (m) => `${m.exam_papers.exams.id} ${m.exam_papers.class_id}`);
  return [...groups.values()].map((marks) => {
    const { exams: exam, class_id: classId } = marks[0].exam_papers;
    return { id: exam.id, classId, name: exam.name, from: exam.starts_on, to: exam.ends_on, result: examResult(marks.map((m) => ({ subject: m.exam_papers.subject, total: Number(m.exam_papers.total_marks), mark: toMark(m) }))) };
  }).sort((a, b) => b.from.localeCompare(a.from));
}

export type ComingPaper = { exam: string; subject: Subject; date: string; start: string };
/** The date sheet that parents may see, from today on. */
export async function readComingPapers(classId: string, today: string): Promise<ComingPaper[]> {
  const { data, error } = await createDb().from("exam_papers").select("subject, date, starts_at, exams!inner(name, dates_out)").eq("class_id", classId).gte("date", today).order("date")
    .overrideTypes<{ subject: Subject; date: string; starts_at: string | null; exams: { name: string; dates_out: boolean } }[], { merge: false }>();
  check("read the date sheet", error);
  return data!.filter((p) => p.exams.dates_out).map((p) => ({ exam: p.exams.name, subject: p.subject, date: p.date, start: p.starts_at ?? "" }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject));
}
