// Allowed by the database too: db/012-school-details.sql
export const SUBJECTS = [
  "Maths", "English", "Urdu", "Science", "Islamiat", "Pakistan Studies", "Social Studies", "Computer", "General Knowledge", "Physics", "Chemistry", "Biology", "Arabic", "Art",
] as const;
export type Subject = (typeof SUBJECTS)[number];

/** A new class starts with these. */
export const USUAL_SUBJECTS: Subject[] = ["Maths", "English", "Urdu", "Science"];

export const SUBJECT_URDU: Record<Subject, string> = {
  Maths: "ریاضی", English: "انگریزی", Urdu: "اردو", Science: "سائنس", Islamiat: "اسلامیات", "Pakistan Studies": "مطالعہ پاکستان",
  "Social Studies": "معاشرتی علوم", Computer: "کمپیوٹر", "General Knowledge": "معلوماتِ عامہ", Physics: "فزکس", Chemistry: "کیمسٹری",
  Biology: "بائیولوجی", Arabic: "عربی", Art: "ڈرائنگ",
};
