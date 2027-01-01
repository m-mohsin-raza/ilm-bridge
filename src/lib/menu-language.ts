import type { Lang } from "./types";

// The side menu of the school and teacher portals in Urdu. The pages themselves stay in English.

export const MENU_COOKIE = "ilm_menu";

const URDU: Record<string, string> = {
  Dashboard: "ڈیش بورڈ",
  Classes: "کلاسیں",
  Students: "طلبہ",
  "Admission forms": "داخلہ فارم",
  "Teacher requests": "ٹیچرز کی درخواستیں",
  Staff: "عملہ",
  "Staff attendance": "عملے کی حاضری",
  Exams: "امتحانات",
  Notices: "اعلانات",
  "Academic calendar": "تعلیمی کیلنڈر",
  Fees: "فیس",
  "Activity record": "تبدیلیوں کا ریکارڈ",
  "School profile": "سکول پروفائل",
  "Scan register": "رجسٹر سکین کریں",
  "My quizzes": "میرے کوئز",
  Homework: "ہوم ورک",
  "Practice questions": "مشقی سوالات",
  Messages: "پیغامات",
  "Leave requests": "چھٹی کی درخواستیں",
  "Parent meetings": "والدین سے ملاقات",
  "Notices and notes": "اعلانات اور نوٹس",
  Timetable: "ٹائم ٹیبل",
  "My leave": "میری چھٹی",
  "Student requests": "طلبہ کی درخواستیں",
  "My classes": "میری کلاسیں",
  "Class teacher": "کلاس ٹیچر",
  "See my profile": "میری پروفائل",
  "Log out": "لاگ آؤٹ",
  "How it works": "طریقہ",
  "Add to home screen": "ہوم سکرین پر لگائیں",
};

/** The words of the menu. A word without Urdu stays in English. */
export const menuText = (text: string, language: Lang) => (language === "ur" ? (URDU[text] ?? text) : text);
export const hasUrdu = (text: string) => text in URDU;
