import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AttendanceCalendar, dayMonth } from "@/components/attendance-calendar";
import { TimetableView } from "@/components/timetable-view";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { VoicePlayer } from "@/components/voice-player";
import { getParentPage } from "@/lib/data";
import { rupees } from "@/lib/fees";
import { longDate, momentInPakistan } from "@/lib/messages";
import { WEAK_BELOW } from "@/lib/calculate";
import { parentAccess } from "@/lib/parent-access";
import { alertKey } from "@/lib/phone-alerts";
import { sampleMode } from "@/lib/sample-mode";
import type { Lang, ParentPage, ParentUpdate } from "@/lib/types";
import { AlertSwitch } from "./alert-switch";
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
    <main dir={isUrdu ? "rtl" : "ltr"} lang={language} className={`min-h-screen bg-white px-[22px] py-7 text-[#131f35] ${isUrdu ? "font-urdu leading-[2.2]" : "leading-7"}`}>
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
    <section className="order-last rounded-[16px] border border-[#e2e6ee] p-5 md:order-none">
      <h2 className="text-[18px] font-bold">{language === "ur" ? "پہلے کا ریکارڈ" : "Earlier"}</h2>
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
    <section className="mt-4 rounded-[16px] border border-[#e2e6ee] p-5">
      <h2 className="text-[18px] font-bold">{language === "ur" ? "کلاس کے لیے" : "For the class"}</h2>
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
    <section className="mt-4 rounded-[16px] border border-[#e2e6ee] p-5">
      <h2 className="text-[18px] font-bold">{isUrdu ? "فیس باقی ہے" : "Fees to pay"}</h2>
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

const NOTES_SHOWN = 8;

function NotesForChild({ notes, language }: { notes: ParentPage["notes"]; language: Lang }) {
  if (notes.length === 0) return null;
  const isUrdu = language === "ur";
  return (
    <section className="mt-4 rounded-[16px] border border-[#e2e6ee] p-5">
      <h2 className="text-[18px] font-bold">{isUrdu ? "پڑھنے کے نوٹس" : "Study notes"}</h2>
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

// On a phone the cards are one column. From a tablet up there are two columns.
const COLUMN = "contents md:flex md:flex-col md:gap-4";

function ParentHome({ data, token, preview }: { data: ParentPage; token: string; preview: boolean }) {
  const { absence, message, updates, language } = data;
  const isUrdu = language === "ur";
  const metrics = [
    { label: isUrdu ? "حاضری" : "Attendance", value: data.attendancePercent, href: `/p/${token}/attendance` },
    { label: isUrdu ? "اوسط نمبر" : "Average marks", value: data.average, href: `/p/${token}/marks` },
  ];
  const key = preview || sampleMode ? null : alertKey();
  const twoColumns = absence !== null || updates.length > 0;

  return (
    <ParentMain language={language} wide>
      <div dir="ltr" className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <header lang="en" className="font-sans leading-normal">
          <h1 className="text-[28px] font-bold leading-tight">{data.studentName}</h1>
          <p className="mt-1 text-[15px] text-[#586478]">{data.className}</p>
        </header>
        <div dir={isUrdu ? "rtl" : "ltr"} className="grid grid-cols-2 gap-3 md:w-[440px]">
          {metrics.map((metric) => (
            <Link key={metric.href} href={metric.href} className="flex flex-wrap items-center justify-between gap-x-2 rounded-[14px] bg-[#e6efff] px-4 py-3">
              <span>
                <span className="block text-[15px]">{metric.label}</span>
                <span className="block text-[14px] font-medium text-[#1448b0]">{isUrdu ? "تفصیل دیکھیں" : "See details"}</span>
              </span>
              <bdi dir="ltr" className="font-sans text-[26px] font-bold leading-tight text-[#0c2d6f]">{metric.value === null ? "—" : `${metric.value}%`}</bdi>
            </Link>
          ))}
        </div>
      </div>

      <div className={`mt-4 grid items-start gap-4 ${twoColumns ? "md:grid-cols-2" : ""}`}>
        {twoColumns ? (
          <div className={COLUMN}>
            {absence ? (
              <section dir={absence.language === "ur" ? "rtl" : "ltr"} lang={absence.language} className={`rounded-[16px] bg-[#feebe9] p-5 ${absence.language === "ur" ? "font-urdu leading-[2.2]" : "font-sans leading-7"}`}>
                <h2 className="text-[18px] font-bold text-[#9f1d28]">{absence.language === "ur" ? "غیر حاضری" : "Absent from school"}</h2>
                <MessageTime at={absence.approvedAt} language={absence.language} className="text-[#7a4a4c]" />
                <p className="mt-1 text-[16px]">{absence.summary}</p>
                {absence.voiceUrl ? <div className="mt-3"><VoicePlayer src={absence.voiceUrl} language={absence.language} /></div> : null}
                <ReplyButtons key={absence.id} token={token} messageId={absence.id} saved={absence.reply} language={absence.language} preview={preview} />
              </section>
            ) : null}
            {updates.length > 0 ? <ParentUpdates updates={updates} language={language} /> : null}
          </div>
        ) : null}

        <div className={COLUMN}>
          {message ? (
            <section className="rounded-[16px] bg-[#0c2d6f] p-5 text-white">
              <h2 className="text-[18px] font-bold">{isUrdu ? "ٹیچر کا پیغام" : "Message from the teacher"}</h2>
              <MessageTime at={message.approvedAt} language={language} className="text-[#cadcfc]" />
              <p className="mt-1 whitespace-pre-line text-[16px]">{message.summary}</p>
              {message.voiceUrl ? <div className="mt-3"><VoicePlayer src={message.voiceUrl} language={language} onNavy /></div> : null}
              <ReplyButtons key={message.id} token={token} messageId={message.id} saved={message.reply} language={language} preview={preview} onNavy />
            </section>
          ) : (
            <section className="rounded-[16px] border border-[#e2e6ee] p-5">
              <h2 className="text-[18px] font-bold">{isUrdu ? "ابھی ٹیچر کا کوئی پیغام نہیں" : "No message from the teacher yet"}</h2>
              <p className="mt-1 text-[15px] text-[#586478]">{isUrdu ? "ٹیچر کا پیغام یہاں آئے گا۔" : "The teacher's message will appear here."}</p>
            </section>
          )}
          {message?.tip ? (
            <section className="rounded-[16px] bg-[#ffeed3] p-5">
              <h2 className="text-[18px] font-bold">{isUrdu ? "آج گھر پر یہ کریں" : "Try this at home today"}</h2>
              <p className="mt-1 whitespace-pre-line text-[16px]">{message.tip}</p>
            </section>
          ) : null}
        </div>
      </div>
      <ClassNotices notices={data.notices} language={language} />
      <UnpaidFees fees={data.fees} language={language} />
      {data.timetable.length > 0 ? (
        <details className="mt-4 rounded-[16px] border border-[#e2e6ee] p-5">
          <summary className="cursor-pointer text-[18px] font-bold">{isUrdu ? "ٹائم ٹیبل" : "Timetable"}</summary>
          <div className="mt-3"><TimetableView timetable={data.timetable} language={language} /></div>
        </details>
      ) : null}
      <NotesForChild notes={data.notes} language={language} />
      {key ? <AlertSwitch token={token} alertKey={key} language={language} /> : null}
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
