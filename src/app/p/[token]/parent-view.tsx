import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, CalendarCheck, CalendarDays, CalendarOff, CalendarX, FileText, Handshake, History, Lightbulb, Megaphone, MessageSquareText, NotebookPen, PencilRuler, TrendingUp, Users, Wallet, type LucideIcon } from "lucide-react";
import { AttendanceCalendar, dayMonth } from "@/components/attendance-calendar";
import { TrendChart } from "@/components/charts";
import { Avatar } from "@/components/avatar";
import { IconTile } from "@/components/icon-tile";
import type { Tone } from "@/components/tones";
import { TimetableView } from "@/components/timetable-view";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { VoicePlayer } from "@/components/voice-player";
import { KIND_COLOUR } from "@/components/kind-colour";
import type { EventKind } from "@/lib/calendar";
import { getParentPage } from "@/lib/data";
import { rupees } from "@/lib/fees";
import { longDate, momentInPakistan } from "@/lib/messages";
import { WEAK_BELOW } from "@/lib/calculate";
import { parentAccess } from "@/lib/parent-access";
import { alertKey } from "@/lib/phone-alerts";
import { sampleMode } from "@/lib/sample-mode";
import type { LeaveStatus } from "@/lib/leave";
import { showTime } from "@/lib/timetable";
import { SUBJECT_URDU } from "@/lib/subjects";
import type { Lang, ParentPage, ParentUpdate } from "@/lib/types";
import { InstallForParent } from "@/components/install-app";
import { AlertSwitch } from "./alert-switch";
import { FirstGuide, GuideAgain } from "./first-guide";
import { LeaveRequestForm } from "./leave-form";
import { MeetingTimes } from "./meeting-times";
import { SiblingList } from "./sibling-list";
import { LinkCheck, LinkProblemView } from "./link-check";
import { ReplyButtons } from "./reply-buttons";

type ParentSection = "home" | "marks" | "attendance";

export function ParentRoute({ params, section }: { params: Promise<{ token: string }>; section: ParentSection }) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="min-h-screen bg-white" />}>
      <ParentData params={params} section={section} />
    </Suspense>
  );
}

async function ParentData({ params, section }: { params: Promise<{ token: string }>; section: ParentSection }) {
  const { token } = await params;
  await connection(); // always fresh, never saved at build time
  const access = await parentAccess(token);
  if (access === "check") return <LinkCheck token={token} />;
  if (access !== "open" && access !== "preview") return <LinkProblemView problem={access} />;
  const data = await getParentPage(token);
  if (!data) return <LinkProblemView problem="none" />;

  if (section === "marks") return <ParentMarks data={data} token={token} />;
  if (section === "attendance") return <ParentAttendance data={data} token={token} />;
  return (
    <>
      {access === "preview" ? <p className="bg-[#ffeed3] px-[22px] py-2.5 text-center text-sm text-[#131f35]">Only a preview for the school. The parent&apos;s buttons do not work here.</p> : null}
      <ParentHome data={data} token={token} preview={access === "preview"} />
    </>
  );
}

/** The whole page is in the parent's language, right to left for Urdu. */
function ParentMain({ language, wide = false, children }: { language: Lang; wide?: boolean; children: React.ReactNode }) {
  const isUrdu = language === "ur";
  return (
    <main dir={isUrdu ? "rtl" : "ltr"} lang={language} className={`min-h-screen bg-[#f7f9fd] px-4 py-5 text-[#131f35] md:px-[22px] md:py-7 ${isUrdu ? "font-urdu leading-[2.2]" : "leading-7"}`}>
      <div className={`mx-auto w-full max-w-[440px] ${wide ? "md:max-w-[1080px]" : ""}`}>{children}</div>
    </main>
  );
}

/** When the teacher approved the message. WhatsApp does not tell us when it arrived. */
function MessageTime({ at, language, className }: { at: string | null; language: Lang; className: string }) {
  if (!at) return null;
  const { day, time } = momentInPakistan(at, language);
  return <p className={`text-[14px] ${className}`}><time dateTime={at}>{day}{language === "ur" ? "، " : ", "}<bdi dir="ltr" className="font-sans">{time}</bdi></time></p>;
}

const UPDATE_DOT = { message: "bg-[#0c2d6f]", absent: "bg-[#b02a2d]", leave: "bg-[#e0b84c]" };
const UPDATE_TITLE = {
  en: { message: "Message from the teacher", absent: "Absent from school", leave: "On leave" },
  ur: { message: "ٹیچر کا پیغام", absent: "اسکول سے غیر حاضر", leave: "چھٹی" },
};

function ParentUpdates({ updates, language }: { updates: ParentUpdate[]; language: Lang }) {
  return (
    <section className={CARD}>
      <CardTitle icon={History} tone="navy">{language === "ur" ? "پہلے کا ریکارڈ" : "Earlier"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {updates.map((update, i) => (
          <li key={`${update.date}-${i}`} className="py-2 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-[16px] font-medium">
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${UPDATE_DOT[update.kind]}`} />
                {UPDATE_TITLE[language][update.kind]}
              </span>
              <span className="shrink-0 text-[14px] text-[#586478]">{longDate(update.date, language)}</span>
            </div>
            {update.kind === "message" ? (
              <p dir={update.language === "ur" ? "rtl" : "ltr"} lang={update.language} className={`text-[15px] text-[#3b475c] ${update.language === "ur" ? "font-urdu leading-[2.2]" : "font-sans leading-6"}`}>{update.summary}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

const NOTICE_TITLE = { en: { homework: "Homework", test: "Test", notice: "Notice", holiday: "Holiday" }, ur: { homework: "ہوم ورک", test: "ٹیسٹ", notice: "نوٹس", holiday: "چھٹی" } };

function ClassNotices({ notices, language }: { notices: ParentPage["notices"]; language: Lang }) {
  if (notices.length === 0) return null;
  return (
    <section className={CARD}>
      <CardTitle icon={Megaphone} tone="red">{language === "ur" ? "کلاس کے لیے" : "For the class"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {notices.map((notice) => (
          <li key={notice.id} className="py-3 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="text-[16px] font-medium">{NOTICE_TITLE[language][notice.kind]}{notice.fromSchool ? <span className="text-[14px] font-normal text-[#586478]"> {language === "ur" ? "(اسکول کی طرف سے)" : "(from the school)"}</span> : null}</span>
              <span className="text-[14px] text-[#586478]">{longDate(notice.dueDate ?? notice.date, language)}</span>
            </div>
            <p dir="auto" className="whitespace-pre-line text-[15px] text-[#3b475c] [overflow-wrap:anywhere]">{notice.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UnpaidFees({ fees, language }: { fees: ParentPage["fees"]; language: Lang }) {
  if (fees.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={Wallet} tone="amber">{isUrdu ? "فیس باقی ہے" : "Fees to pay"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {fees.map((fee) => (
          <li key={fee.id} className="flex flex-wrap items-center justify-between gap-x-3 py-3">
            <span>
              <span className="block text-[16px] font-medium [overflow-wrap:anywhere]"><bdi>{fee.title}</bdi></span>
              <span className={`block text-[14px] ${fee.isLate ? "text-[#b02a2d]" : "text-[#586478]"}`}>
                {isUrdu ? (fee.isLate ? "آخری تاریخ گزر چکی ہے: " : "آخری تاریخ: ") : fee.isLate ? "Was due on " : "Pay by "}{longDate(fee.dueDate, language)}
              </span>
            </span>
            <span className="text-[18px] font-bold text-[#0c2d6f]">{isUrdu ? `${rupees(fee.amount)} روپے` : `Rs ${rupees(fee.amount)}`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[14px] text-[#586478]">{isUrdu ? "اگر آپ فیس دے چکے ہیں تو اسکول کو بتا دیں۔" : "If you have already paid, please tell the school."}</p>
    </section>
  );
}

const EVENT_NAME: Record<EventKind, { en: string; ur: string }> = {
  term: { en: "Term", ur: "ٹرم" }, exam: { en: "Exams", ur: "امتحان" }, holiday: { en: "Holiday", ur: "چھٹی" }, meeting: { en: "Meeting", ur: "میٹنگ" }, event: { en: "Event", ur: "تقریب" },
};

/** What comes next in the school's calendar. */
function SchoolDays({ events, language }: { events: ParentPage["events"]; language: Lang }) {
  if (events.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={CalendarDays} tone="green">{isUrdu ? "آنے والے دن" : "Coming up at school"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {events.map((e) => (
          <li key={e.id} className="py-3 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <bdi className="min-w-0 text-[16px] font-medium [overflow-wrap:anywhere]">{e.title}</bdi>
              <span className={`shrink-0 rounded-full px-3 text-[13px] ${KIND_COLOUR[e.kind]}`}>{EVENT_NAME[e.kind][language]}</span>
            </div>
            <p className="text-[14px] text-[#586478]">{longDate(e.from, language)}{e.to === e.from ? "" : isUrdu ? ` سے ${longDate(e.to, language)} تک` : ` to ${longDate(e.to, language)}`}</p>
            {e.note ? <p dir="auto" className="whitespace-pre-line text-[15px] text-[#3b475c] [overflow-wrap:anywhere]">{e.note}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

const NOTES_SHOWN = 8;

function NotesForChild({ notes, language }: { notes: ParentPage["notes"]; language: Lang }) {
  if (notes.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={BookOpen} tone="blue">{isUrdu ? "پڑھنے کے نوٹس" : "Study notes"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {notes.slice(0, NOTES_SHOWN).map((note) => (
          <li key={note.id}>
            <a href={note.href} target="_blank" rel="noreferrer" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
              <span dir="ltr" className="min-w-0 font-sans leading-6">
                <span className="block text-[16px] font-medium text-[#1448b0]">{note.title}</span>
                <span className="block text-[14px] text-[#586478]">{note.topic}, {note.subject}</span>
              </span>
              {note.isWeak ? <span className="rounded-full bg-[#ffeed3] px-3 text-[13px] text-[#8a5200]">{isUrdu ? "اس کی مشق کریں" : "Practise this"}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const subjectName = (subject: keyof typeof SUBJECT_URDU, language: Lang) => (language === "ur" ? SUBJECT_URDU[subject] : subject);

function HomeworkForChild({ homework, today, language }: { homework: ParentPage["homework"]; today: string; language: Lang }) {
  if (homework.length === 0) return null;
  const isUrdu = language === "ur";
  const state = (h: ParentPage["homework"][number]): [string, string] | null =>
    h.done === true ? [isUrdu ? "ہو گیا" : "Done", "bg-[#e1f7e7] text-[#1b683e]"]
      : h.done === false ? [isUrdu ? "نہیں کیا" : "Not done", "bg-[#feebe9] text-[#b02a2d]"]
        : h.dueDate >= today ? [isUrdu ? "کرنا ہے" : "To do", "bg-[#ffeed3] text-[#8a5200]"] : null;
  return (
    <section className={CARD}>
      <CardTitle icon={NotebookPen} tone="blue">{isUrdu ? "ہوم ورک" : "Homework"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {homework.map((h) => {
          const tag = state(h);
          return (
            <li key={h.id} className="py-3 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[16px] font-medium">{subjectName(h.subject, language)}</span>
                {tag ? <span className={`shrink-0 rounded-full px-3 text-[13px] ${tag[1]}`}>{tag[0]}</span> : null}
              </div>
              <p dir="auto" className="whitespace-pre-line text-[15px] text-[#3b475c] [overflow-wrap:anywhere]">{h.task}</p>
              <p className="text-[14px] text-[#586478]">{isUrdu ? "کس دن کے لیے: " : "For "}{longDate(h.dueDate, language)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const PRACTICE_SHOWN = 4;

function PracticeForChild({ practice, language }: { practice: ParentPage["practice"]; language: Lang }) {
  if (practice.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={PencilRuler} tone="blue">{isUrdu ? "گھر پر مشق کے سوال" : "Practice questions"}</CardTitle>
      <ul className="divide-y divide-[#e2e6ee]">
        {practice.slice(0, PRACTICE_SHOWN).map((set) => (
          <li key={set.id} className="py-3 last:pb-0">
            <details>
              <summary className="cursor-pointer text-[16px] font-medium"><bdi>{set.topic}</bdi>{isUrdu ? "، " : ", "}{subjectName(set.subject, language)}{set.isWeak ? <span className="ms-2 inline-block rounded-full bg-[#ffeed3] px-3 text-[13px] font-normal text-[#8a5200]">{isUrdu ? "اس کی مشق کریں" : "Practise this"}</span> : null}</summary>
              <ol className="mt-2 list-decimal space-y-2 ps-6 text-[15px]">{set.questions.map((q, i) => <li key={i}><span dir="auto" className="block [overflow-wrap:anywhere]">{q.question}</span></li>)}</ol>
              <details className="mt-3">
                <summary className="cursor-pointer text-[15px] font-medium text-[#1448b0]">{isUrdu ? "جواب دیکھیں" : "Show the answers"}</summary>
                <ol className="mt-1 list-decimal space-y-1 ps-6 text-[15px] text-[#1b683e]">{set.questions.map((q, i) => <li key={i}><span dir="auto" className="block [overflow-wrap:anywhere]">{q.answer}</span></li>)}</ol>
              </details>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

const LEAVE_STATE: Record<LeaveStatus, { en: string; ur: string; colour: string }> = {
  pending: { en: "Waiting", ur: "جواب کا انتظار ہے", colour: "bg-[#ffeed3] text-[#8a5200]" },
  approved: { en: "Approved", ur: "منظور", colour: "bg-[#e1f7e7] text-[#1b683e]" },
  declined: { en: "Not approved", ur: "منظور نہیں ہوئی", colour: "bg-[#feebe9] text-[#b02a2d]" },
};

function LeaveForChild({ leave, today, token, language, preview }: { leave: ParentPage["leave"]; today: string; token: string; language: Lang; preview: boolean }) {
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={CalendarOff} tone="green">{isUrdu ? "چھٹی" : "Leave"}</CardTitle>
      {leave.length > 0 ? (
        <ul className="divide-y divide-[#e2e6ee]">
          {leave.slice(0, 3).map((l) => (
            <li key={l.id} className="py-3 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[16px] font-medium">{longDate(l.from, language)}{l.to === l.from ? "" : isUrdu ? ` سے ${longDate(l.to, language)} تک` : ` to ${longDate(l.to, language)}`}</span>
                <span className={`shrink-0 rounded-full px-3 text-[13px] ${LEAVE_STATE[l.status].colour}`}>{LEAVE_STATE[l.status][language]}</span>
              </div>
              {l.answer ? <p dir="auto" className="text-[15px] text-[#3b475c] [overflow-wrap:anywhere]">{l.answer}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <LeaveRequestForm token={token} today={today} language={language} preview={preview} />
    </section>
  );
}

/** When the next exams are. */
function DateSheet({ papers, language }: { papers: ParentPage["papers"]; language: Lang }) {
  if (papers.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className={CARD}>
      <CardTitle icon={CalendarDays} tone="blue">{isUrdu ? "امتحان کی تاریخیں" : "Exam dates"}</CardTitle>
      {[...new Set(papers.map((p) => p.exam))].map((exam) => (
        <div key={exam} className="mt-2">
          <bdi className="text-[15px] text-[#586478]">{exam}</bdi>
          <ul className="divide-y divide-[#e2e6ee]">
            {papers.filter((p) => p.exam === exam).map((p) => (
              <li key={p.subject} className="flex items-center justify-between gap-3 py-2">
                <span className="text-[16px] font-medium">{subjectName(p.subject, language)}</span>
                <span className="text-end text-[14px] text-[#586478]">{longDate(p.date, language)}{p.start ? <>{isUrdu ? "، " : ", "}<bdi dir="ltr" className="font-sans">{showTime(p.start)}</bdi></> : null}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Result cards and the report card, to open and print. */
function ReportCards({ exams, token, language }: { exams: ParentPage["exams"]; token: string; language: Lang }) {
  const isUrdu = language === "ur";
  const row = "flex items-center justify-between gap-3 py-3 text-[16px]";
  return (
    <section className={CARD}>
      <CardTitle icon={FileText} tone="blue">{isUrdu ? "رپورٹ کارڈ" : "Report cards"}</CardTitle>
      <ul className="mt-1 divide-y divide-[#e2e6ee]">
        {exams.map((e) => <li key={`${e.id}-${e.classId}`}><Link href={`/p/${token}/report?exam=${e.id}`} className={row}><bdi className="font-medium text-[#1448b0] [overflow-wrap:anywhere]">{e.name}</bdi>{e.percent === null ? null : <bdi dir="ltr" className="shrink-0 font-sans font-semibold text-[#0c2d6f]">{e.percent}% {e.grade}</bdi>}</Link></li>)}
        <li><Link href={`/p/${token}/report`} className={row}><span className="font-medium text-[#1448b0]">{isUrdu ? "اس سال کا رپورٹ کارڈ" : "Report card of this year"}</span></Link></li>
      </ul>
    </section>
  );
}

/** The only chart for parents: marks of each week. */
function Performance({ progress, language }: { progress: ParentPage["progress"]; language: Lang }) {
  if (progress.length < 2) return null;
  const isUrdu = language === "ur";
  const change = progress.at(-1)!.percent - progress.at(-2)!.percent;
  const news = Math.abs(change) < 3
    ? isUrdu ? "نمبر پچھلے ٹیسٹ جتنے ہی ہیں۔" : "About the same as last time."
    : change > 0
      ? isUrdu ? "نمبر پہلے سے بہتر ہوئے ہیں۔" : "Better than last time."
      : isUrdu ? "نمبر پہلے سے کم ہوئے ہیں۔" : "Lower than last time.";
  return (
    <section className={CARD}>
      <CardTitle icon={TrendingUp} tone="blue">{isUrdu ? "ٹیسٹ کے نمبر" : "Test marks over time"}</CardTitle>
      <p className="mb-2 text-[15px] text-[#586478]">{news}</p>
      <div className="font-sans leading-normal">
        <TrendChart data={progress.map((w) => ({ label: dayMonth(w.date), value: w.percent, note: `${w.quizzes} ${w.quizzes === 1 ? "test" : "tests"} this week` }))} label={isUrdu ? "ٹیسٹ کے نمبر" : "Test marks"} height={200} />
      </div>
    </section>
  );
}

function CardTitle({ icon, tone, children }: { icon: LucideIcon; tone: Tone; children: React.ReactNode }) {
  return <h2 className="flex items-center gap-3 text-[18px] font-bold"><IconTile icon={icon} tone={tone} />{children}</h2>;
}

const CARD = "rounded-[18px] border border-[#e2e6ee] bg-white p-5";
// On a phone the cards are one column, the newest news first. From a tablet up there are two columns.
const COLUMN = "min-w-0 space-y-4";

function ParentHome({ data, token, preview }: { data: ParentPage; token: string; preview: boolean }) {
  const { absence, message, updates, language } = data;
  const isUrdu = language === "ur";
  const metrics = [
    { label: isUrdu ? "حاضری" : "Attendance", value: data.attendancePercent, href: `/p/${token}/attendance`, icon: CalendarCheck, tone: "green" as const },
    { label: isUrdu ? "اوسط نمبر" : "Average marks", value: data.average, href: `/p/${token}/marks`, icon: TrendingUp, tone: "blue" as const },
  ];
  const key = preview || sampleMode ? null : alertKey();

  return (
    <ParentMain language={language} wide>
      <div className="rounded-[20px] bg-[#0c2d6f] p-5 text-white md:flex md:items-center md:justify-between md:gap-6 md:p-6">
        <header dir="ltr" lang="en" className="flex min-w-0 items-center gap-4 font-sans leading-normal">
          <Avatar name={data.studentName} photo={data.photo} className="size-14 bg-white/15 text-lg" />
          <span className="min-w-0">
            <h1 className="text-[24px] font-bold leading-tight md:text-[28px]">{data.studentName}</h1>
            <p className="mt-1 text-[15px] text-[#cadcfc]">{data.className}</p>
          </span>
        </header>
        <div className="mt-5 grid grid-cols-2 gap-3 md:mt-0 md:w-[440px]">
          {metrics.map(({ label, value, href, icon, tone }) => (
            <Link key={href} href={href} className="rounded-[14px] bg-white px-4 py-3 text-[#131f35] hover:bg-[#e6efff]">
              <span className="flex items-center gap-2 text-[15px]"><IconTile icon={icon} tone={tone} size="size-8" />{label}</span>
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <bdi dir="ltr" className="font-sans text-[26px] font-bold leading-tight text-[#0c2d6f]">{value === null ? "—" : `${value}%`}</bdi>
                <span className="text-[14px] font-medium text-[#1448b0]">{isUrdu ? "تفصیل دیکھیں" : "See details"}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      {data.siblings.length > 0 && !preview ? (
        <section className={`mt-4 ${CARD}`}>
          <CardTitle icon={Users} tone="navy">{isUrdu ? "آپ کے دوسرے بچے" : "Your other children"}</CardTitle>
          <SiblingList token={token} siblings={data.siblings} language={language} />
        </section>
      ) : null}
      {preview ? null : <FirstGuide token={token} language={language} />}
      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        <div className={COLUMN}>
          {absence ? (
            <section dir={absence.language === "ur" ? "rtl" : "ltr"} lang={absence.language} className={`rounded-[18px] bg-[#feebe9] p-5 ${absence.language === "ur" ? "font-urdu leading-[2.2]" : "font-sans leading-7"}`}>
              <h2 className="flex items-center gap-3 text-[18px] font-bold text-[#9f1d28]"><CalendarX aria-hidden="true" className="size-5 shrink-0" />{absence.language === "ur" ? "غیر حاضری" : "Absent from school"}</h2>
              <MessageTime at={absence.approvedAt} language={absence.language} className="text-[#7a4a4c]" />
              <p className="mt-1 text-[16px]">{absence.summary}</p>
              {absence.voiceUrl ? <div className="mt-3"><VoicePlayer src={absence.voiceUrl} language={absence.language} /></div> : null}
              <ReplyButtons key={absence.id} token={token} messageId={absence.id} saved={absence.reply} language={absence.language} preview={preview} />
            </section>
          ) : null}
          {message ? (
            <section className={CARD}>
              <CardTitle icon={MessageSquareText} tone="green">{isUrdu ? "ٹیچر کا پیغام" : "Message from the teacher"}</CardTitle>
              <MessageTime at={message.approvedAt} language={language} className="text-[#586478]" />
              <p className="mt-1 whitespace-pre-line text-[16px]">{message.summary}</p>
              {message.voiceUrl ? <div className="mt-3"><VoicePlayer src={message.voiceUrl} language={language} /></div> : null}
              <ReplyButtons key={message.id} token={token} messageId={message.id} saved={message.reply} language={language} preview={preview} />
            </section>
          ) : (
            <section className={CARD}>
              <h2 className="text-[18px] font-bold">{isUrdu ? "ابھی ٹیچر کا کوئی پیغام نہیں" : "No message from the teacher yet"}</h2>
              <p className="mt-1 text-[15px] text-[#586478]">{isUrdu ? "ٹیچر کا پیغام یہاں آئے گا۔" : "The teacher's message will appear here."}</p>
            </section>
          )}
          {message?.tip ? (
            <section className="rounded-[18px] bg-[#ffeed3] p-5">
              <h2 className="flex items-center gap-3 text-[18px] font-bold"><Lightbulb aria-hidden="true" className="size-5 shrink-0 text-[#8d5406]" />{isUrdu ? "آج گھر پر یہ کریں" : "Try this at home today"}</h2>
              <p className="mt-1 whitespace-pre-line text-[16px]">{message.tip}</p>
            </section>
          ) : null}
          <HomeworkForChild homework={data.homework} today={data.today} language={language} />
          <ClassNotices notices={data.notices} language={language} />
          <PracticeForChild practice={data.practice} language={language} />
          <LeaveForChild leave={data.leave} today={data.today} token={token} language={language} preview={preview} />
          {data.meetings.mine.length + data.meetings.free.length > 0 ? (
            <section className={CARD}>
              <CardTitle icon={Handshake} tone="green">{isUrdu ? "ٹیچر سے ملاقات" : "Meet the teacher"}</CardTitle>
              <MeetingTimes token={token} meetings={data.meetings} language={language} preview={preview} />
            </section>
          ) : null}
          <NotesForChild notes={data.notes} language={language} />
        </div>

        <div className={COLUMN}>
          <Performance progress={data.progress} language={language} />
          <DateSheet papers={data.papers} language={language} />
          <ReportCards exams={data.exams} token={token} language={language} />
          <SchoolDays events={data.events} language={language} />
          <UnpaidFees fees={data.fees} language={language} />
          {updates.length > 0 ? <ParentUpdates updates={updates} language={language} /> : null}
          {key ? <AlertSwitch token={token} alertKey={key} language={language} /> : null}
          <InstallForParent language={language} />
        </div>
      </div>
      {data.timetable.length > 0 ? (
        <details className={`mt-4 ${CARD}`}>
          <summary className="cursor-pointer text-[18px] font-bold">{isUrdu ? "ٹائم ٹیبل" : "Timetable"}</summary>
          <div className="mt-3"><TimetableView timetable={data.timetable} language={language} /></div>
        </details>
      ) : null}
      {preview ? null : <GuideAgain token={token} language={language} />}
    </ParentMain>
  );
}

function ParentHeader({ language, token, title }: { language: Lang; token: string; title: string }) {
  return (
    <header className="mb-4">
      <Link href={`/p/${token}`} aria-label={language === "ur" ? "واپس جائیں" : "Back"} className="inline-flex items-center gap-3 text-[18px] font-semibold">
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5 rtl:-scale-x-100"><path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {title}
      </Link>
    </header>
  );
}

function ParentMarks({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const weakTopic = data.topics.find((topic) => topic.percent < WEAK_BELOW); // lowest first
  const heading = data.topics.length === 0
    ? isUrdu ? "ابھی نمبر نہیں آئے" : "No marks yet"
    : weakTopic
      ? isUrdu ? `${weakTopic.topic} میں مدد چاہیے` : `${weakTopic.topic} needs help`
      : isUrdu ? "کوئی کمزور موضوع نہیں" : "No weak topics";
  return (
    <ParentMain language={data.language}>
      <ParentHeader language={data.language} token={token} title={isUrdu ? "نمبر" : "Marks"} />
      <h1 className={`text-[25px] font-bold ${isUrdu ? "" : "leading-tight"}`}>{heading}</h1>
      {data.average !== null ? (
        <p className="mt-1 text-[15px] text-[#586478]">{isUrdu ? "اوسط نمبر" : "Average marks"} <bdi dir="ltr" className="font-sans">{data.average}%</bdi></p>
      ) : null}
      <div dir="ltr" lang="en" className="mt-5 space-y-5 font-sans leading-normal">
        {data.topics.map((topic) => <TopicProgressBar key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
      </div>
    </ParentMain>
  );
}

function ParentAttendance({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const { days } = data;
  const presentDays = days.filter((day) => day.status === "present").length;
  const missed = days.filter((day) => day.status !== "present");
  const anyLeave = missed.some((day) => day.status === "leave");
  const reason = (status: string) => (status === "leave" ? (isUrdu ? "چھٹی" : "Leave") : isUrdu ? "غیر حاضر" : "Absent");
  return (
    <ParentMain language={data.language}>
      <ParentHeader language={data.language} token={token} title={isUrdu ? "حاضری" : "Attendance"} />
      {days.length > 0 ? (
        <div className="mb-5">
          <h1 className={`text-[25px] font-bold ${isUrdu ? "" : "leading-tight"}`}>{isUrdu ? `${days.length} میں سے ${presentDays} دن حاضر` : `${presentDays} of ${days.length} days present`}</h1>
          {!isUrdu ? <p className="mt-1 text-[15px] text-[#586478]">{dayMonth(days[0].date)} to {dayMonth(days[days.length - 1].date)}</p> : null}
        </div>
      ) : null}
      <AttendanceCalendar days={days} language={data.language} />
      {missed.length > 0 ? (
        <section className="mt-6 border-t border-[#e2e6ee] pt-4">
          <h2 className="text-[18px] font-bold">{isUrdu ? "غیر حاضری کے دن" : "Days missed"}</h2>
          <ul className="mt-2 space-y-2 text-[15px]">
            {missed.map((day) => (
              <li key={day.date} className="flex items-center justify-between gap-3">
                <span>{longDate(day.date, data.language)}</span>
                {!isUrdu || anyLeave ? <span className="text-[#586478]">{reason(day.status)}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </ParentMain>
  );
}
