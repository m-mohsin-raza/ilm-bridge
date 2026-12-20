import "server-only";
import { requireTeacher } from "./auth";
import { sampleMode } from "./sample-mode";
import { readScanForm, toScanForm } from "./scan-data";
import type { ClassPage, Message, ParentPage, ScanForm, StudentPage } from "./types";

// What the pages read. Call these in server components, inside <Suspense>.
// Functions that change something go in src/lib/actions.ts.

/** Everything on the class page, for the class of the logged-in teacher. */
export async function getClassPage(): Promise<ClassPage> {
  await requireTeacher();

  const dayDates = [
    "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20",
    "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27",
    "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11",
    "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
  ];
  const makeDays = (absentDays: number[], leaveDays: number[] = []) =>
    dayDates.map((date, index) => ({
      date,
      status: absentDays.includes(index) ? "absent" as const : leaveDays.includes(index) ? "leave" as const : "present" as const,
    }));

  const students: ClassPage["students"] = [
    { id: "student-01", rollNo: 1, name: "Ahmed Bilal", days: makeDays([1, 4, 6, 9, 12, 15, 18, 21, 24], [7]), average: 56, weakTopics: [{ subject: "Science", topic: "Matter", percent: 38 }, { subject: "Maths", topic: "Geometry", percent: 43 }, { subject: "English", topic: "Comprehension", percent: 47 }], status: "at_risk" },
    { id: "student-02", rollNo: 2, name: "Ali Hassan", days: makeDays([3, 8, 15, 24]), average: 65, weakTopics: [{ subject: "Maths", topic: "Fractions", percent: 46 }], status: "needs_help" },
    { id: "student-03", rollNo: 3, name: "Saad Qureshi", days: makeDays([5, 14, 22]), average: 62, weakTopics: [{ subject: "Maths", topic: "Fractions", percent: 48 }], status: "needs_help" },
    { id: "student-04", rollNo: 4, name: "Hamza Tariq", days: makeDays([6, 19]), average: 65, weakTopics: [{ subject: "English", topic: "Tenses", percent: 42 }], status: "needs_help" },
    { id: "student-05", rollNo: 5, name: "Daniyal Malik", days: makeDays([2, 10, 16, 22]), average: 65, weakTopics: [{ subject: "English", topic: "Tenses", percent: 49 }], status: "needs_help" },
    { id: "student-06", rollNo: 6, name: "Iqra Butt", days: makeDays([8]), average: 66, weakTopics: [], status: "on_track" },
    { id: "student-07", rollNo: 7, name: "Maryam Iqbal", days: makeDays([5, 11, 20]), average: 68, weakTopics: [], status: "on_track" },
    { id: "student-08", rollNo: 8, name: "Ayesha Siddiqui", days: makeDays([4, 19]), average: 68, weakTopics: [], status: "on_track" },
    { id: "student-09", rollNo: 9, name: "Zainab Akhtar", days: makeDays([10]), average: 65, weakTopics: [], status: "on_track" },
    { id: "student-10", rollNo: 10, name: "Usman Ghani", days: makeDays([3, 12, 20]), average: 70, weakTopics: [], status: "on_track" },
    { id: "student-11", rollNo: 11, name: "Hiba Noor", days: makeDays([5, 16]), average: 74, weakTopics: [], status: "on_track" },
    { id: "student-12", rollNo: 12, name: "Bilal Shah", days: makeDays([7, 14, 21]), average: 72, weakTopics: [], status: "on_track" },
    { id: "student-13", rollNo: 13, name: "Maham Raza", days: makeDays([2]), average: 81, weakTopics: [], status: "on_track" },
    { id: "student-14", rollNo: 14, name: "Rayyan Abbas", days: makeDays([9, 18]), average: 77, weakTopics: [], status: "on_track" },
    { id: "student-15", rollNo: 15, name: "Fatima Saleem", days: makeDays([6, 13, 20, 23]), average: 79, weakTopics: [], status: "on_track" },
    { id: "student-16", rollNo: 16, name: "Hassan Rauf", days: makeDays([11, 19]), average: 73, weakTopics: [], status: "on_track" },
    { id: "student-17", rollNo: 17, name: "Zoya Khalid", days: makeDays([1, 17, 22]), average: 84, weakTopics: [], status: "on_track" },
    { id: "student-18", rollNo: 18, name: "Omar Farooq", days: makeDays([4]), average: 76, weakTopics: [], status: "on_track" },
    { id: "student-19", rollNo: 19, name: "Anaya Javed", days: makeDays([8, 15]), average: 82, weakTopics: [], status: "on_track" },
    { id: "student-20", rollNo: 20, name: "Taha Nadeem", days: makeDays([12, 18, 23]), average: 71, weakTopics: [], status: "on_track" },
  ];

  return {
    className: "Class 6-A",
    teacherName: "Miss Ayesha",
    lastDate: "2026-12-18",
    presentCount: 18,
    messagesToReview: 7,
    absentToReview: 2,
    toWrite: ["student-01", "student-02", "student-03", "student-04", "student-05"],
    students,
    weakestTopics: [
      { topic: "Fractions", subject: "Maths", students: ["Ali", "Saad"] },
      { topic: "Tenses", subject: "English", students: ["Hamza", "Daniyal"] },
      { topic: "Matter", subject: "Science", students: ["Ahmed"] },
      { topic: "Geometry", subject: "Maths", students: ["Ahmed"] },
      { topic: "Comprehension", subject: "English", students: ["Ahmed"] },
    ],
  };
}

/** One student of the logged-in teacher's class, or null if there is no such student. Then call notFound(). */
export async function getStudent(id: string): Promise<StudentPage | null> {
  const classPage = await getClassPage();
  const classStudent = classPage.students.find((student) => student.id === id);
  if (!classStudent) return null;

  const rollNoById: Record<string, number> = {
    "student-01": 3,
    "student-02": 1,
    "student-03": 9,
    "student-04": 5,
    "student-05": 13,
    "student-06": 18,
    "student-07": 8,
    "student-08": 4,
    "student-09": 6,
    "student-10": 7,
    "student-11": 10,
    "student-12": 11,
    "student-13": 12,
    "student-14": 14,
    "student-15": 15,
    "student-16": 16,
    "student-17": 17,
    "student-18": 19,
    "student-19": 20,
    "student-20": 2,
  };

  if (id === "student-02") {
    const schoolDates = [
      "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20",
      "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27",
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11",
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
    ];
    const absentDates = new Set(["2026-11-20", "2026-11-23", "2026-12-18"]);
    return {
      id,
      rollNo: 1,
      name: "Ali Hassan",
      parentName: "Hassan Raza",
      language: "ur",
      average: 65,
      topics: [
        { subject: "Maths", topic: "Fractions", percent: 30 },
        { subject: "Science", topic: "Plants", percent: 60 },
        { subject: "Maths", topic: "Decimals", percent: 60 },
        { subject: "Science", topic: "Matter", percent: 70 },
        { subject: "Urdu", topic: "Comprehension", percent: 70 },
        { subject: "English", topic: "Tenses", percent: 75 },
        { subject: "Urdu", topic: "Grammar", percent: 80 },
        { subject: "English", topic: "Comprehension", percent: 80 },
        { subject: "Maths", topic: "Geometry", percent: 80 },
      ],
      days: schoolDates.map((date) => ({ date, status: absentDates.has(date) ? "absent" as const : "present" as const })),
      quizzes: [
        { title: "Quiz 1", subject: "Maths", topic: "Fractions", obtained: 3, total: 10, date: "2026-11-20" },
        { title: "Quiz 3", subject: "Maths", topic: "Fractions", obtained: 3, total: 10, date: "2026-12-07" },
      ],
    };
  }

  return {
    id,
    rollNo: rollNoById[id],
    name: classStudent.name,
    parentName: `${classStudent.name.split(" ")[0]} Parent`,
    language: "en",
    average: classStudent.average,
    topics: [
      { subject: "Maths", topic: "Fractions", percent: 55 },
      { subject: "Science", topic: "Plants", percent: 60 },
      { subject: "Maths", topic: "Decimals", percent: 60 },
      { subject: "Science", topic: "Matter", percent: 70 },
      { subject: "Urdu", topic: "Comprehension", percent: 70 },
      { subject: "English", topic: "Tenses", percent: 75 },
      { subject: "Urdu", topic: "Grammar", percent: 80 },
      { subject: "English", topic: "Comprehension", percent: 80 },
      { subject: "Maths", topic: "Geometry", percent: 80 },
    ],
    days: classStudent.days,
    quizzes: [
      { title: "Quiz 1", subject: "Maths", topic: "Fractions", obtained: 5, total: 10, date: "2026-11-20" },
      { title: "Quiz 2", subject: "Science", topic: "Plants", obtained: 6, total: 10, date: "2026-11-25" },
    ],
  };
}

/** For the scan page: old topics to suggest, and empty rows for typing by hand. */
export async function getScanForm(): Promise<ScanForm> {
  const teacher = await requireTeacher();
  if (sampleMode) {
    const { sampleClassList, sampleQuizzes } = await import("./sample-class");
    return toScanForm(sampleClassList(), sampleQuizzes);
  }
  return readScanForm(teacher.classId);
}

/** Messages to review, approved ones, and those opened in WhatsApp in the last 7 days. */
export async function getMessages(filter?: { kind: "absence" }): Promise<Message[]> {
  const parentNames = ["Hassan Raza", "Nadeem Bilal", "Qureshi Sahib", "Tariq Mahmood", "Rauf Malik"];
  const phones = Array.from({ length: 20 }, (_, index) => `+92 300 000${String(index + 1).padStart(4, "0")}`);
  const parentLinks = ["abc123", "abc124", "abc125", "abc126", "abc127"];
  const progressCopy = [
    {
      greeting: "السلام علیکم حسن رضا صاحب،",
      summary: "علی سائنس اور انگریزی میں ٹھیک جا رہا ہے، لیکن ریاضی میں کسر (Fractions) اسے مشکل لگ رہی ہے۔ دونوں ٹیسٹوں میں 10 میں سے 3 نمبر آئے۔",
      tip: "آج گھر پر روٹی کے چار برابر حصے کریں اور علی سے پوچھیں کہ آدھی روٹی میں کتنے حصے ہیں۔",
    },
    { greeting: "السلام علیکم،", summary: "احمد حاضری اور نمبروں میں مزید بہتری لا سکتا ہے۔ اس کی پیش رفت پر نظر رکھیں۔", tip: "آج احمد سے پوچھیں کہ اسکول میں اس نے کیا سیکھا۔" },
    { greeting: "السلام علیکم،", summary: "سعد دوسرے مضامین میں ٹھیک جا رہا ہے، لیکن ریاضی میں کسر اسے مشکل لگ رہی ہے۔", tip: "آج سعد کے ساتھ کسر کے چند سوال حل کریں۔" },
    { greeting: "السلام علیکم،", summary: "حمزہ انگریزی میں ٹھیک جا رہا ہے، لیکن Tenses پر مزید مشق کی ضرورت ہے۔", tip: "آج حمزہ سے تین جملے لکھنے کو کہیں۔" },
    { greeting: "السلام علیکم،", summary: "دانیال کو انگریزی میں Tenses پر مزید مشق کی ضرورت ہے۔", tip: "آج دانیال کے ساتھ چند جملوں کی مشق کریں۔" },
  ];
  const messages: Message[] = [
    ...[
      { studentId: "sample-1", studentName: "Ali Hassan", parentName: parentNames[0], reason: "Fractions", phone: phones[0], copy: progressCopy[0], facts: [{ title: "Fractions", lines: ["Quiz 1: 3 out of 10", "Quiz 3: 3 out of 10"] }, { title: "English", lines: ["Tenses 75%", "Comprehension 80%"] }, { title: "Attendance", lines: ["22 of 25 days present"] }] },
      { studentId: "sample-3", studentName: "Ahmed Bilal", parentName: parentNames[1], reason: "Attendance and marks", phone: phones[1], copy: progressCopy[1], facts: [{ title: "Science", lines: ["Plants 65%"] }, { title: "Attendance", lines: ["22 of 25 days present"] }] },
      { studentId: "sample-9", studentName: "Saad Qureshi", parentName: parentNames[2], reason: "Fractions", phone: phones[2], copy: progressCopy[2], facts: [{ title: "Fractions", lines: ["Quiz 1: 3 out of 10", "Quiz 3: 5 out of 10"] }, { title: "Attendance", lines: ["23 of 25 days present"] }] },
      { studentId: "sample-5", studentName: "Hamza Tariq", parentName: parentNames[3], reason: "Tenses", phone: phones[3], copy: progressCopy[3], facts: [{ title: "English", lines: ["Tenses 45%", "Grammar 70%"] }, { title: "Attendance", lines: ["24 of 25 days present"] }] },
      { studentId: "sample-13", studentName: "Daniyal Malik", parentName: parentNames[4], reason: "Tenses", phone: phones[4], copy: progressCopy[4], facts: [{ title: "English", lines: ["Tenses 48%", "Grammar 68%"] }, { title: "Attendance", lines: ["22 of 25 days present"] }] },
    ].map((sample, index): Message => ({
      id: `progress-${index + 1}`,
      studentId: sample.studentId,
      studentName: sample.studentName,
      parentName: sample.parentName,
      kind: "progress",
      reason: sample.reason,
      language: "ur",
      body: [sample.copy.greeting, sample.copy.summary, sample.copy.tip, "مس عائشہ"].join("\n"),
      greeting: sample.copy.greeting,
      summary: sample.copy.summary,
      tip: sample.copy.tip,
      signOff: "مس عائشہ",
      voiceUrl: null,
      status: "draft",
      facts: sample.facts,
      phone: sample.phone,
      waLink: null,
      parentLink: `https://ilmbridge.example/p/${parentLinks[index]}`,
    })),
    ...[
      { studentId: "sample-1", studentName: "Ali Hassan", parentName: parentNames[0], phone: phones[0], token: parentLinks[0] },
      { studentId: "sample-3", studentName: "Ahmed Bilal", parentName: parentNames[1], phone: phones[1], token: parentLinks[1] },
    ].map((sample, index): Message => {
      const greeting = "السلام علیکم،";
      const summary = `${sample.studentName} جمعہ 18 دسمبر کو اسکول سے غیر حاضر ہے۔ اگر کوئی مسئلہ ہو تو اسی نمبر پر بتا دیں۔`;
      const facts = [{ title: "Friday 18 December", lines: ["Marked absent"] }, { title: "Attendance", lines: ["22 of 25 days present"] }];
      return {
        id: `absence-${index + 1}`,
        studentId: sample.studentId,
        studentName: sample.studentName,
        parentName: sample.parentName,
        kind: "absence",
        reason: "Absent on 18 December",
        language: "ur",
        body: [greeting, summary, "Miss Ayesha"].join("\n"),
        greeting,
        summary,
        tip: null,
        signOff: "Miss Ayesha",
        voiceUrl: null,
        status: "draft",
        facts,
        phone: sample.phone,
        waLink: null,
        parentLink: `https://ilmbridge.example/p/${sample.token}`,
      };
    }),
  ];
  return filter?.kind ? messages.filter((message) => message.kind === filter.kind) : messages;
}

/** For the public parent page. No login: the token in the link is the key. Null if the link is wrong. */
export async function getParentPage(token: string): Promise<ParentPage | null> {
  const dates = [
    "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20",
    "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27",
    "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11",
    "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
  ];
  const days = (absent: string[], leave: string[] = []) => dates.map((date) => ({
    date,
    status: absent.includes(date) ? "absent" as const : leave.includes(date) ? "leave" as const : "present" as const,
  }));
  const aliTopics: ParentPage["topics"] = [
    { subject: "Maths", topic: "Fractions", percent: 30 },
    { subject: "Science", topic: "Plants", percent: 60 },
    { subject: "Maths", topic: "Decimals", percent: 60 },
    { subject: "Science", topic: "Matter", percent: 70 },
    { subject: "Urdu", topic: "Comprehension", percent: 70 },
    { subject: "English", topic: "Tenses", percent: 75 },
    { subject: "Urdu", topic: "Grammar", percent: 80 },
    { subject: "English", topic: "Comprehension", percent: 80 },
    { subject: "Maths", topic: "Geometry", percent: 80 },
  ];
  const ayeshaTopics: ParentPage["topics"] = [
    { subject: "Science", topic: "Plants", percent: 60 },
    { subject: "English", topic: "Comprehension", percent: 60 },
    { subject: "Urdu", topic: "Comprehension", percent: 60 },
    { subject: "Maths", topic: "Fractions", percent: 65 },
    { subject: "English", topic: "Tenses", percent: 70 },
    { subject: "Science", topic: "Matter", percent: 70 },
    { subject: "Maths", topic: "Geometry", percent: 70 },
    { subject: "Maths", topic: "Decimals", percent: 80 },
    { subject: "Urdu", topic: "Grammar", percent: 80 },
  ];
  const pages: Record<string, ParentPage> = {
    "sample-1": {
      studentName: "Ali Hassan",
      className: "Class 6-A",
      language: "ur",
      message: {
        summary: "علی سائنس اور انگریزی میں ٹھیک جا رہا ہے، لیکن ریاضی میں کسر (Fractions) اسے مشکل لگ رہی ہے۔ دونوں ٹیسٹوں میں 10 میں سے 3 نمبر آئے۔",
        tip: "آج گھر پر روٹی کے چار برابر حصے کریں اور علی سے پوچھیں کہ آدھی روٹی میں کتنے حصے ہیں۔",
        voiceUrl: null,
      },
      attendancePercent: 88,
      average: 65,
      topics: aliTopics,
      days: days(["2026-11-20", "2026-11-23", "2026-12-18"]),
    },
    "sample-4": {
      studentName: "Ayesha Siddiqui",
      className: "Class 6-A",
      language: "en",
      message: {
        summary: "Ayesha has no weak topic at the moment, and the average is 68%. The lowest marks are 60%, in Plants and Comprehension, so a little practice there will help.",
        tip: "Ask Ayesha to teach you one thing from today's lesson in her own words.",
        voiceUrl: null,
      },
      attendancePercent: 84,
      average: 68,
      topics: ayeshaTopics,
      days: days(["2026-11-25", "2026-12-16"], ["2026-12-01", "2026-12-02"]),
    },
    "sample-no-message": {
      studentName: "Fatima Noor",
      className: "Class 6-A",
      language: "en",
      message: null,
      attendancePercent: 84,
      average: 68,
      topics: ayeshaTopics,
      days: days(["2026-11-25", "2026-12-16"], ["2026-12-01", "2026-12-02"]),
    },
  };
  return pages[token] ?? null;
}
