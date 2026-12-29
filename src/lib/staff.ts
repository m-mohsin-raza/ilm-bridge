import { positionLabel, POSITIONS, type Position } from "./positions";
import type { School } from "./school";
import { SUBJECTS } from "./subjects";
import { lessonsOf } from "./timetable";

// Who works in the school and what they do, for the dashboard. No database here: npm run test:school

export type StaffRow = {
  id: string; name: string; position: Position; title: string; responsibilities: string; active: boolean; photo: string | null;
  jobs: string[];   // "Class teacher of Class 6-A", "Maths in Class 6-B"
  lessons: number;  // in a week
};

export function staffRows({ classes, teachers }: School): StaffRow[] {
  return teachers
    .map((t): StaffRow => ({
      id: t.id, name: t.name, position: t.position, title: positionLabel(t.position, t.department), responsibilities: t.responsibilities, active: t.active, photo: t.photo,
      jobs: classes.flatMap((c) => {
        const subjects = SUBJECTS.filter((s) => c.subjects[s] === t.id);
        return [...(c.classTeacher === t.id ? [`Class teacher of ${c.name}`] : []), ...(subjects.length > 0 ? [`${subjects.join(", ")} in ${c.name}`] : [])];
      }),
      lessons: lessonsOf(t.id, classes).length,
    }))
    .sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || a.name.localeCompare(b.name));
}
