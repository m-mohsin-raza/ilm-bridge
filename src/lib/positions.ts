// What a person is in the school, from the top down. The position decides what they may open.

export const POSITIONS = ["principal", "vice_principal", "hod", "senior_teacher", "teacher", "junior_teacher", "intern"] as const;
export type Position = (typeof POSITIONS)[number];

type About = {
  label: string;
  /** The portal they log in to. */
  portal: "school" | "teacher";
  /** May be a class teacher, who takes attendance and writes to parents. */
  canLead: boolean;
  /** Shown to the school when it chooses a position. */
  can: string;
};

export const ABOUT_POSITION: Record<Position, About> = {
  principal: { label: "Principal", portal: "school", canLead: false, can: "Opens the school portal and manages everything" },
  vice_principal: { label: "Vice principal", portal: "school", canLead: false, can: "Opens the school portal and manages everything" },
  hod: { label: "Head of department", portal: "teacher", canLead: true, can: "Can lead a class and enter marks. Heads the department you type below" },
  senior_teacher: { label: "Senior teacher", portal: "teacher", canLead: true, can: "Can lead a class and enter marks" },
  teacher: { label: "Teacher", portal: "teacher", canLead: true, can: "Can lead a class and enter marks" },
  junior_teacher: { label: "Junior teacher", portal: "teacher", canLead: true, can: "Can lead a class and enter marks" },
  intern: { label: "Intern", portal: "teacher", canLead: false, can: "Can enter marks of their subjects. Cannot lead a class or write to parents" },
};

export const roleOf = (position: Position): "admin" | "teacher" => (ABOUT_POSITION[position].portal === "school" ? "admin" : "teacher");

/** "Head of department, Sciences" */
export function positionLabel(position: Position | "office", department = ""): string {
  if (position === "office") return "School office";
  return [ABOUT_POSITION[position].label, department].filter(Boolean).join(", ");
}
