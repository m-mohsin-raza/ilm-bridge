import { z } from "zod";
import { className, GRADES, splitName } from "./school";

// Moving every student to the next class. No database here: npm run test:school

export const FINISHED = "finished"; // the student has finished the last class and leaves the school
export const KEEP = "";             // this class does not move now
/** Class id to the next class id, FINISHED or KEEP. */
export type Choices = Record<string, string>;
export type MoveClass = { id: string; name: string };
export type MoveStudent = { id: string; name: string; rollNo: number; classId: string };
export type MoveRow = { id: string; from: string; to: string; roll: number; result: "moved" | "stayed" | "finished" };

export const moveForm = z.object({
  choices: z.record(z.guid(), z.union([z.guid(), z.literal(FINISHED), z.literal(KEEP)])),
  stays: z.array(z.guid()).max(5000),
  count: z.number().int().min(1).max(5000), // what the school saw when it pressed the button
});
export type MoveForm = z.output<typeof moveForm>;

/** Class 5-A goes to Class 6-A if the school has it, else to any section of class 6. The last class finishes. */
export function suggestChoices(classes: MoveClass[]): Choices {
  return Object.fromEntries(classes.map((c) => {
    const { grade, section } = splitName(c.name);
    const next = GRADES[GRADES.findIndex((g) => g === grade) + 1];
    if (!next) return [c.id, FINISHED];
    const same = classes.find((o) => o.name === className({ grade: next, section }));
    const any = classes.find((o) => splitName(o.name).grade === next);
    return [c.id, (same ?? any)?.id ?? KEEP];
  }));
}

/**
 * One row for every student of the classes that move. stays: students who repeat their class.
 * Who already sits in a class keeps the roll number. Who comes in keeps theirs if it is free, or gets the next free one.
 */
export function planMoves(students: MoveStudent[], choices: Choices, stays: string[]): MoveRow[] {
  const repeats = new Set(stays);
  const order = [...students].sort((a, b) => a.classId.localeCompare(b.classId) || a.rollNo - b.rollNo);
  const goes = (s: MoveStudent) => choices[s.classId] ?? KEEP;
  const leavesClass = (s: MoveStudent) => goes(s) !== KEEP && !repeats.has(s.id);
  const used = new Map<string, Set<number>>();
  const taken = (classId: string) => used.get(classId) ?? used.set(classId, new Set()).get(classId)!;
  for (const s of order) if (!leavesClass(s)) taken(s.classId).add(s.rollNo);

  const waiting: MoveRow[] = [];
  const rows = order.flatMap((s): MoveRow[] => {
    const to = goes(s);
    if (to === KEEP) return [];
    if (!leavesClass(s)) return [{ id: s.id, from: s.classId, to: s.classId, roll: s.rollNo, result: "stayed" }];
    if (to === FINISHED) return [{ id: s.id, from: s.classId, to: s.classId, roll: s.rollNo, result: "finished" }];
    const row: MoveRow = { id: s.id, from: s.classId, to, roll: s.rollNo, result: "moved" };
    if (taken(to).has(s.rollNo)) waiting.push(row);
    else taken(to).add(s.rollNo);
    return [row];
  });
  for (const row of waiting) {
    let roll = 1;
    while (taken(row.to).has(roll)) roll++;
    row.roll = roll;
    taken(row.to).add(roll);
  }
  return rows;
}
