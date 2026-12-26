import { z } from "zod";
import { todayInPakistan } from "./register";
import { SUBJECTS, type Subject } from "./subjects";

// What teachers share with the whole class: notices and study notes.

export const NOTICE_LABEL = { homework: "Homework", test: "Test", notice: "Notice", holiday: "Holiday" } as const;
export type NoticeKind = keyof typeof NOTICE_LABEL;
export type Notice = { id: string; kind: NoticeKind; body: string; dueDate: string | null; date: string; fromSchool: boolean };
/** One notice of the school office, for one or many classes. */
export type SchoolNotice = { batch: string; kind: NoticeKind; body: string; dueDate: string | null; date: string; classes: string[] };

/** href opens the web page or the file. A link to a file works for one day. */
export type StudyNote = { id: string; subject: Subject; topic: string; title: string; href: string; isFile: boolean };

export type SharePage = {
  className: string;
  isClassTeacher: boolean;
  subjects: Subject[];                          // the ones this teacher may add notes for
  topics: { subject: string; topic: string }[]; // from the marks, to suggest
  notices: Notice[];
  notes: StudyNote[];
  notesPath: string | null;                     // for tuition teachers, "/n/..."
};

export const noticeForm = z.object({
  kind: z.enum(["homework", "test", "notice", "holiday"]),
  body: z.string().trim().min(1, "Write the notice first.").max(500, "Use 500 letters or fewer."),
  dueDate: z
    .string()
    .transform((day) => day || null)
    .pipe(z.iso.date("Choose a correct date.").refine((day) => day >= todayInPakistan(), "This date has passed.").nullable()),
});
export type NoticeForm = z.input<typeof noticeForm>;

export const MAX_FILE = 4_000_000;
const noteFile = z.file().max(MAX_FILE, "The file is bigger than 4 MB.").mime(["application/pdf", "image/jpeg", "image/png", "image/webp"], "Choose a PDF or a photo.");

export const noteForm = z
  .object({
    subject: z.enum(SUBJECTS, "Choose a subject."),
    topic: z.string().trim().min(1, "Type the topic.").max(80, "Use 80 letters or fewer for the topic."),
    title: z.string().trim().min(1, "Type a title.").max(100, "Use 100 letters or fewer for the title."),
    url: z.string().trim().transform((url) => url || null).pipe(z.url({ protocol: /^https$/, error: "Paste a full link that starts with https://" }).max(1000).nullable()),
    file: z.preprocess((file) => (file instanceof File && file.size > 0 ? file : null), noteFile.nullable()),
  })
  .refine((note) => (note.url === null) !== (note.file === null), "Choose a file or paste a link, not both.");
export type NewNote = z.output<typeof noteForm>;
