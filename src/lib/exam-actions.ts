"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { counted } from "./activity";
import { record } from "./activity-data";
import { requireAdmin, requireTeacher } from "./auth";
import { dateSheet, examForm, examMarks, type ExamForm, type PaperForm } from "./exams";
import { readExams, readPaper, removeExam, saveDateSheet, saveExam, saveExamFlag, saveExamMarks } from "./exam-data";
import { sampleMode } from "./sample-mode";
import type { SchoolResult } from "./school";
import { readClassNames } from "./school-data";

// Each one checks the login first and never trusts what it is given.

const refresh = () => { revalidatePath("/school", "layout"); revalidatePath("/teacher", "layout"); };
const problem = (error: z.ZodError) => ({ ok: false as const, error: error.issues[0].message });
const GONE = { ok: false, error: "This exam is no longer here. Open the page again." } as const;
const exam = async (id: string) => (await readExams(z.guid().parse(id)))[0];

/** id null adds a new exam. */
export async function writeExam(id: string | null, form: ExamForm): Promise<SchoolResult<{ id: string }>> {
  const me = await requireAdmin();
  const checked = examForm.safeParse(form);
  if (!checked.success) return problem(checked.error);
  if (sampleMode) return { ok: true, id: "sample" };
  const result = await saveExam(z.guid().nullable().parse(id), checked.data);
  if (result.ok) await record(me, "marks", `${id ? "Changed" : "Added"} the exam ${checked.data.name}`);
  refresh();
  return result;
}

export async function deleteExam(id: string): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (sampleMode) return { ok: true };
  const old = await exam(id);
  if (!old) return GONE;
  await removeExam(id);
  await record(me, "marks", `Deleted the exam ${old.name} with all its marks`);
  refresh();
  return { ok: true };
}

/** What parents see. Results also lock the marks for the teachers. */
export async function showExam(id: string, what: "dates" | "results", on: boolean): Promise<SchoolResult> {
  const me = await requireAdmin();
  if (sampleMode) return { ok: true };
  const old = await exam(id);
  if (!old) return GONE;
  const flag = z.enum(["dates", "results"]).parse(what) === "dates" ? "dates_out" : "results_out";
  if (on && old.papers.length === 0) return { ok: false, error: "Add a date sheet first." };
  if (on && what === "results" && !old.papers.some((p) => p.marked > 0)) return { ok: false, error: "No marks are typed yet." };
  const result = await saveExamFlag(id, flag, z.boolean().parse(on));
  if (result.ok) await record(me, "marks", `${on ? "Showed" : "Hid"} the ${what === "dates" ? "date sheet" : "results"} of ${old.name} ${on ? "to" : "from"} parents`);
  refresh();
  return result;
}

export async function writeDateSheet(id: string, classIds: string[], papers: PaperForm[]): Promise<SchoolResult> {
  const me = await requireAdmin();
  const classes = z.array(z.guid()).min(1, "Choose at least one class.").max(100).safeParse(classIds);
  if (!classes.success) return problem(classes.error);
  if (sampleMode) return { ok: true };
  const old = await exam(id);
  if (!old) return GONE;
  const checked = dateSheet(old).safeParse(papers);
  if (!checked.success) return problem(checked.error);
  const names = (await readClassNames()).filter((c) => classes.data.includes(c.id)).map((c) => c.name);
  if (names.length !== new Set(classes.data).size) return { ok: false, error: "One of these classes no longer exists. Open the page again." };
  const result = await saveDateSheet(old, [...new Set(classes.data)], checked.data);
  if (result.ok) await record(me, "marks", `Date sheet of ${old.name} for ${names.length > 3 ? counted(names.length, "class", "classes") : names.join(", ")}`);
  refresh();
  return result;
}

/** A teacher types the marks of one paper. */
export async function writeExamMarks(paperId: string, marks: Record<string, string>): Promise<SchoolResult<{ saved: number }>> {
  const teacher = await requireTeacher();
  if (sampleMode) return { ok: true, saved: 0 };
  const paper = await readPaper(teacher.classId, z.guid().parse(paperId));
  if (!paper || !teacher.subjects.includes(paper.subject)) return GONE;
  const checked = examMarks(paper.total).safeParse(marks);
  if (!checked.success) return problem(checked.error);
  const result = await saveExamMarks(teacher.classId, paper, checked.data);
  if (result.ok) await record(teacher, "marks", `${teacher.className}, ${paper.subject} marks of ${paper.examName}: ${counted(result.saved, "student")}`);
  refresh();
  return result;
}
