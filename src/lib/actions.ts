"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeacher } from "./auth";
import { checkRows, scanDetails, toScanRows } from "./register";
import { sampleMode } from "./sample-mode";
import { readClassList, readRegister, saveRegister } from "./scan-data";
import type { ScanDetails, ScanResult, ScanRow } from "./types";

// What the buttons call. Anyone can send a request to these functions,
// so each one checks the login first and never trusts what it is given.

const photoFile = z.file().max(4_000_000).mime(["image/jpeg", "image/png", "image/webp"]);

/** Reads a register photo. Gives back every student in the class, ready for the teacher to check. */
export async function readPhoto(details: ScanDetails, photo: File): Promise<ScanResult> {
  const teacher = await requireTeacher();
  const quiz = scanDetails.parse(details);
  const file = photoFile.safeParse(photo);
  if (!file.success) return { ok: false, reason: "unreadable" };

  if (sampleMode) {
    const { sampleClassList, sampleReading } = await import("./sample-class");
    return { ok: true, rows: toScanRows(quiz, sampleClassList(), sampleReading(quiz))! };
  }
  try {
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const rows = await readRegister(quiz, { type: file.data.type, bytes }, await readClassList(teacher.classId));
    return rows ? { ok: true, rows } : { ok: false, reason: "unreadable" };
  } catch (error) {
    console.error("Reading the photo failed:", error instanceof Error ? error.message : error);
    return { ok: false, reason: "failed" };
  }
}

/** Saves the checked rows and gives back how many students were saved. Throws if it could not save. */
export async function saveRecords(details: ScanDetails, rows: ScanRow[]): Promise<number> {
  const teacher = await requireTeacher();
  const quiz = scanDetails.parse(details);
  if (sampleMode) {
    const { sampleClassList } = await import("./sample-class");
    return checkRows(quiz, rows, sampleClassList()).filled.length;
  }
  const saved = await saveRegister(teacher.classId, quiz, rows);
  revalidatePath("/teacher", "layout"); // so the class page shows the new numbers
  return saved;
}
