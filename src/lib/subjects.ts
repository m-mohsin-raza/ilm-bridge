export const SUBJECTS = ["Maths", "English", "Urdu", "Science"] as const;
export type Subject = (typeof SUBJECTS)[number];
