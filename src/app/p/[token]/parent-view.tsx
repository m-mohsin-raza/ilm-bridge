import { Suspense } from "react";
import Link from "next/link";
import { AttendanceCalendar } from "@/components/attendance-calendar";
import { ErrorTestSwitch } from "@/components/error-card";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import { VoicePlayer } from "@/components/ui/voice-player";
import { getParentPage } from "@/lib/data";
import type { ParentPage } from "@/lib/types";

type ParentSection = "home" | "marks" | "attendance";
const SAMPLE_VOICE_URL = "/made-up/ali-hassan-urdu-voice.mp3";

export function ParentRoute({ params, searchParams, section }: { params: Promise<{ token: string }>; searchParams: Promise<{ state?: string | string[]; voice?: string | string[] }>; section: ParentSection }) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="min-h-screen bg-[#f7f9fd]" />}>
      <ErrorTestSwitch><ParentData params={params} searchParams={searchParams} section={section} /></ErrorTestSwitch>
    </Suspense>
  );
}

async function ParentData({ params, searchParams, section }: { params: Promise<{ token: string }>; searchParams: Promise<{ state?: string | string[]; voice?: string | string[] }>; section: ParentSection }) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const data = await getParentPage(token);
  const stateData = query.state === "no-message" && data ? { ...data, message: null } : data;
  const voiceUrl = query.voice === "none"
    ? null
    : query.voice === "sample" && stateData?.studentName === "Ali Hassan" && stateData.language === "ur"
      ? SAMPLE_VOICE_URL
      : stateData?.message?.voiceUrl;
  const parentData = stateData?.message ? { ...stateData, message: { ...stateData.message, voiceUrl: voiceUrl ?? null } } : stateData;
  return <ParentView token={token} data={parentData} section={section} />;
}

function ParentView({ token, data, section }: { token: string; data: ParentPage | null; section: ParentSection }) {
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f9fd] px-5 py-8">
        <section className="w-full max-w-[440px] rounded-[16px] bg-white p-6">
          <h1 className="text-lg font-bold text-[#131f35]">This link does not work</h1>
          <p className="mt-2 text-sm text-[#6c7688]">Please ask the class teacher for a new link.</p>
          <p dir="rtl" lang="ur" className="mt-3 text-right font-urdu leading-[2.2] text-[#6c7688]">یہ لنک کام نہیں کر رہا۔ ٹیچر سے نیا لنک مانگیں۔</p>
        </section>
      </main>
    );
  }

  if (section === "home") return <ParentHome data={data} token={token} />;
  if (section === "marks") return <ParentMarks data={data} token={token} />;
  return <ParentAttendance data={data} token={token} />;
}

function ParentHome({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const rightText = isUrdu ? "font-urdu leading-[2.2]" : "";
  const detailsLabel = isUrdu ? "تفصیل دیکھیں" : "See details";
  const metrics = isUrdu
    ? [
        { label: "حاضری", value: data.attendancePercent, href: `/p/${token}/attendance` },
        { label: "اوسط نمبر", value: data.average, href: `/p/${token}/marks` },
      ]
    : [
        { label: "Attendance", value: data.attendancePercent, href: `/p/${token}/attendance` },
        { label: "Average marks", value: data.average, href: `/p/${token}/marks` },
      ];

  return (
    <main dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-screen bg-[#f7f9fd] px-5 py-7 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
      <div className="mx-auto w-full max-w-[440px] space-y-4">
        <header dir="ltr" className="text-left">
          <h1 className="text-[28px] font-bold leading-tight text-[#131f35]">{data.studentName}</h1>
          <p className="mt-1 text-sm text-[#6c7688]">{data.className}</p>
        </header>

        {data.message ? (
          <>
            <section className="rounded-[16px] bg-[#131f35] p-5 text-white">
              <h2 dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`text-base font-bold ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left"}`}>
                {isUrdu ? "ٹیچر کا پیغام" : "Message from the teacher"}
              </h2>
              <p dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`mt-2 whitespace-pre-line text-sm ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left leading-6"}`}>
                {data.message.summary}
              </p>
              {isUrdu && data.message.voiceUrl ? <div className="mt-4"><VoicePlayer voiceUrl={data.message.voiceUrl} tone="light" /></div> : null}
            </section>

            {data.message.tip ? (
              <section className="rounded-[16px] bg-[#fff1d6] p-5 text-[#131f35]">
                <h2 dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`text-base font-bold ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left"}`}>
                  {isUrdu ? "آج گھر پر یہ کریں" : "Try this at home today"}
                </h2>
                <p dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`mt-2 text-sm ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left leading-6"}`}>
                  {data.message.tip}
                </p>
              </section>
            ) : null}
          </>
        ) : (
          <section className="rounded-[16px] bg-white p-5">
            <h2 className="text-base font-bold text-[#131f35]">No message from the teacher yet</h2>
            <p className="mt-2 text-sm leading-6 text-[#6c7688]">Attendance and marks are shown below. The teacher&apos;s message will appear here.</p>
          </section>
        )}

        <div dir={isUrdu ? "rtl" : "ltr"} className="grid grid-cols-2 gap-3">
          {metrics.map((metric) => (
            <Link key={metric.href} href={metric.href} dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-[130px] rounded-[14px] bg-[#e6efff] p-4 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
              <span className={`block text-xs text-[#50617c] ${isUrdu ? "font-urdu" : ""}`}>{metric.label}</span>
              <span dir="ltr" className="mt-1 block text-[28px] font-bold leading-tight text-[#131f35]">{metric.value === null ? "—" : `${metric.value}%`}</span>
              <span className={`mt-3 block text-sm font-medium text-[#1957d2] underline underline-offset-2 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>{detailsLabel}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

function ParentHeader({ data, token, title }: { data: ParentPage; token: string; title: string }) {
  const isUrdu = data.language === "ur";
  return (
    <header dir="ltr" className="mb-6 flex items-center justify-between">
      {isUrdu ? (
        <>
          <h1 dir="rtl" lang="ur" className="text-lg font-bold text-[#131f35] font-urdu leading-[2.2]">{title}</h1>
          <Link href={`/p/${token}`} aria-label="Back to parent page" className="text-2xl leading-none text-[#1957d2]">&gt;</Link>
        </>
      ) : (
        <>
          <Link href={`/p/${token}`} aria-label="Back to parent page" className="text-2xl leading-none text-[#1957d2]">&lt;</Link>
          <h1 className="text-lg font-bold text-[#131f35]">{title}</h1>
        </>
      )}
    </header>
  );
}

function ParentMarks({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const weakTopic = data.topics.find((topic) => topic.percent < 50);
  const average = data.average === null ? "—" : `${data.average}%`;
  const heading = isUrdu
    ? weakTopic ? `${weakTopic.topic} میں مدد چاہیے` : "کوئی کمزور موضوع نہیں"
    : weakTopic ? "[Fractions needs help]" : "No weak topics";
  return (
    <main dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-screen bg-[#f7f9fd] px-5 py-7 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
      <div className="mx-auto w-full max-w-[440px]">
        <ParentHeader data={data} token={token} title={isUrdu ? "نمبر" : "Marks"} />
        <div className="mb-5">
          <h2 dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`text-[25px] font-bold leading-tight text-[#131f35] ${isUrdu ? "text-right font-urdu" : "text-left"}`}>{heading}</h2>
          <p dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`mt-1 text-sm text-[#6c7688] ${isUrdu ? "text-right font-urdu" : "text-left"}`}>
            {isUrdu ? `اوسط نمبر ${average}` : `Average marks ${average}`}
          </p>
        </div>
        <div className="space-y-5" dir="ltr">
          {data.topics.map((topic) => <TopicProgressBar key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
        </div>
      </div>
    </main>
  );
}

function ParentAttendance({ data, token }: { data: ParentPage; token: string }) {
  const isUrdu = data.language === "ur";
  const presentDays = data.days.filter((day) => day.status === "present").length;
  const missedDays = isUrdu
    ? [
        { date: "جمعہ 20 نومبر", status: null },
        { date: "پیر 23 نومبر", status: null },
        { date: "جمعہ 18 دسمبر", status: null },
      ]
    : [
        { date: "Wednesday 25 November", status: "Absent" },
        { date: "Tuesday 1 December", status: "Leave" },
        { date: "Wednesday 2 December", status: "Leave" },
        { date: "Wednesday 16 December", status: "Absent" },
      ];
  return (
    <main dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-screen bg-[#f7f9fd] px-5 py-7 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
      <div className="mx-auto w-full max-w-[440px]">
        <ParentHeader data={data} token={token} title={isUrdu ? "حاضری" : "Attendance"} />
        <div className="mb-5">
          <h2 dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`text-[25px] font-bold leading-tight text-[#131f35] ${isUrdu ? "text-right font-urdu" : "text-left"}`}>
            {isUrdu ? `25 میں سے ${presentDays} دن حاضر` : `${presentDays} of ${data.days.length} days present`}
          </h2>
          {!isUrdu ? <p className="mt-1 text-sm text-[#6c7688]">16 November to 18 December</p> : null}
        </div>
        <AttendanceCalendar days={data.days} language={data.language} showDateRange={false} />
        <section className="mt-6 border-t border-[#dfe4ec] pt-4">
          <h3 dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`text-base font-bold text-[#131f35] ${isUrdu ? "font-urdu" : ""}`}>
            {isUrdu ? "غیر حاضری کے دن" : "Days missed"}
          </h3>
          <ul className="mt-2 space-y-2">
            {missedDays.map((day, index) => (
              <li key={index} dir={isUrdu ? "rtl" : "ltr"} className="flex items-center justify-between gap-3 text-sm text-[#586478]">
                <span lang={isUrdu ? "ur" : "en"} className={isUrdu ? "font-urdu leading-[2.2]" : ""}>{day.date}</span>
                {day.status ? <span className="text-[#6c7688]">{day.status}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
