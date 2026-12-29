// The activity record: who changed what, and when. No database here.

export const AREA_LABEL = {
  attendance: "Attendance", marks: "Marks", students: "Students", classes: "Classes", staff: "Staff",
  fees: "Fees", calendar: "Calendar", notices: "Notices and notes", messages: "Messages", school: "School profile",
} as const;
export type Area = keyof typeof AREA_LABEL;
export const isArea = (text: string): text is Area => Object.hasOwn(AREA_LABEL, text);

/** at is a moment. person is kept as text, because the account may be deleted later. */
export type Activity = { id: string; at: string; person: string; area: Area; what: string };

const NAMES_SHOWN = 5;

/** "Ali, Sara and 3 more" */
export function some(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length > NAMES_SHOWN) return `${items.slice(0, NAMES_SHOWN).join(", ")} and ${items.length - NAMES_SHOWN} more`;
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

export const counted = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
