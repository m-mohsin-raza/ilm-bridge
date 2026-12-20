import { Suspense } from "react";
import Link from "next/link";
import { AttendanceCalendar, dayMonth } from "@/components/attendance-calendar";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { VoicePlayer } from "@/components/voice-player";
import { getParentPage } from "@/lib/data";
import { longDate } from "@/lib/messages";
import { WEAK_BELOW } from "@/lib/calculate";
import type { Lang, ParentPage } from "@/lib/types";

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
  const data = await getParentPage(token);
  return <ParentView token={token} data={data} section={section} />;
}

function ParentView({ token, data, section }: { token: string; data: ParentPage | null; section: ParentSection }) {
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-5 py-8">
        <section className="w-full max-w-[440px] rounded-[16px] border border-[#e2e6ee] bg-white p-6">
          <h1 className="text-lg font-bold text-[#131f35]">This link does not work</h1>
          <p className="mt-2 text-sm text-[#586478]">Please ask the class teacher for a new link.</p>
          <p dir="rtl" lang="ur" className="mt-3 text-right font-urdu leading-[2.2] text-[#586478]">یہ لنک کام نہیں کر رہا۔ ٹیچر سے نیا لنک مانگیں۔</p>
        </section>
      </main>
    );
  }

  if (section === "home") return <ParentHome data={data} token={token} />;
  if (section === "marks") return <ParentMarks data={data} token={token} />;
  return <ParentAttendance data={data} token={token} />;
}

/** The whole page is in the parent's language, right to left for Urdu. */
function ParentMain({ language, children }: { language: Lang; children: React.ReactNode }) {
  const isUrdu = language === "ur";
  return (
    <main dir={isUrdu ? "rtl" : "ltr"} lang={language} className={`min-h-screen bg-white px-[22px] py-7 text-[#131f35] ${isUrdu ? "font-urdu leading-[2.2]" : "leading-7"}`}>
      <div className="mx-auto w-full max-w-[440px]">{children}</div>
    </main>
  );
}

function ParentHome({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const metrics = [
    { label: isUrdu ? "حاضری" : "Attendance", value: data.attendancePercent, href: `/p/${token}/attendance` },
    { label: isUrdu ? "اوسط نمبر" : "Average marks", value: data.average, href: `/p/${token}/marks` },
  ];

  return (
    <ParentMain language={data.language}>
      <div className="space-y-4">
        <header dir="ltr" lang="en" className="text-left font-sans leading-normal">
          <h1 className="text-[28px] font-bold leading-tight">{data.studentName}</h1>
          <p className="mt-1 text-[15px] text-[#586478]">{data.className}</p>
        </header>

        {data.absence ? (
          <section dir={data.absence.language === "ur" ? "rtl" : "ltr"} lang={data.absence.language} className={`rounded-[16px] bg-[#feebe9] p-5 ${data.absence.language === "ur" ? "font-urdu leading-[2.2]" : "font-sans leading-7"}`}>
            <h2 className="text-[18px] font-bold text-[#9f1d28]">{data.absence.language === "ur" ? "غیر حاضری" : "Absent from school"}</h2>
            <p className="mt-1 text-[16px]">{data.absence.summary}</p>
            {data.absence.voiceUrl ? <div className="mt-4"><VoicePlayer src={data.absence.voiceUrl} language={data.absence.language} /></div> : null}
          </section>
        ) : null}

        {data.message ? (
          <>
            <section className="rounded-[16px] bg-[#0c2d6f] p-5 text-white">
              <h2 className="text-[18px] font-bold">{isUrdu ? "ٹیچر کا پیغام" : "Message from the teacher"}</h2>
              <p className="mt-1 whitespace-pre-line text-[16px]">{data.message.summary}</p>
              {data.message.voiceUrl ? <div className="mt-4"><VoicePlayer src={data.message.voiceUrl} language={data.language} onNavy /></div> : null}
            </section>
            {data.message.tip ? (
              <section className="rounded-[16px] bg-[#ffeed3] p-5">
                <h2 className="text-[18px] font-bold">{isUrdu ? "آج گھر پر یہ کریں" : "Try this at home today"}</h2>
                <p className="mt-1 whitespace-pre-line text-[16px]">{data.message.tip}</p>
              </section>
            ) : null}
          </>
        ) : data.absence ? null : (
          <section className="rounded-[16px] border border-[#e2e6ee] p-5">
            <h2 className="text-[18px] font-bold">{isUrdu ? "ابھی ٹیچر کا کوئی پیغام نہیں" : "No message from the teacher yet"}</h2>
            <p className="mt-1 text-[15px] text-[#586478]">
              {isUrdu ? "حاضری اور نمبر نیچے دیے گئے ہیں۔ ٹیچر کا پیغام یہاں آئے گا۔" : "Attendance and marks are shown below. The teacher's message will appear here."}
            </p>
          </section>
        )}

        <div className="grid grid-cols-2 gap-3">
          {metrics.map((metric) => (
            <Link key={metric.href} href={metric.href} className="rounded-[14px] bg-[#e6efff] p-4">
              <span className="block text-[15px]">{metric.label}</span>
              <span className="block font-sans text-[28px] font-bold leading-tight text-[#0c2d6f]"><bdi dir="ltr">{metric.value === null ? "—" : `${metric.value}%`}</bdi></span>
              <span className="mt-2 block text-[15px] font-medium text-[#1448b0]">{isUrdu ? "تفصیل دیکھیں" : "See details"}</span>
            </Link>
          ))}
        </div>
      </div>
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
