import { Suspense } from "react";
import Link from "next/link";
import { getOverview } from "@/lib/data";
import { shortDate } from "@/lib/messages";
import { LoadingCards } from "../loading-cards";

const AT_RISK_SHOWN = 8;
const show = (value: number | null) => (value === null ? "—" : `${value}%`);

async function OverviewData() {
  const { students, today, average, needHelp, classes, atRisk, weakTopics } = await getOverview();
  const cards = [
    { label: "Students", value: String(students), note: `in ${classes.length} ${classes.length === 1 ? "class" : "classes"}` },
    {
      label: "Present today",
      value: today.classesMarked > 0 ? `${today.present} of ${today.marked}` : "—",
      note: today.classesMarked > 0 ? `${today.classesMarked} of ${classes.length} classes took attendance` : "No attendance yet today",
    },
    { label: "Average marks", value: show(average), note: "of all students" },
    { label: "Need help", value: String(needHelp), note: "low attendance or a weak topic" },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <h1 className="text-[28px] font-bold leading-tight text-[#0c2d6f] md:text-[32px]">Overview</h1>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-[16px] bg-[#e6efff] p-4 md:p-5">
            <dt className="text-sm text-[#131f35]">{card.label}</dt>
            <dd className="mt-1 text-[26px] font-bold leading-tight text-[#0c2d6f]">{card.value}</dd>
            <dd className="mt-1 text-[13px] leading-5 text-[#586478]">{card.note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Classes</h2>
          {classes.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">Add your first class on the Classes page.</p> : (
            <ul className="divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee]">
              {classes.map((c) => (
                <li key={c.id}>
                  <Link href={`/school/classes/${c.id}`} className="block px-5 py-4 hover:bg-[#f7f9fd]">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="font-semibold text-[#131f35]">{c.name}</span>
                      <span className="text-sm text-[#586478]">{c.teacherName ?? "No class teacher"}</span>
                    </div>
                    {c.students === 0 ? <p className="mt-1 text-sm text-[#586478]">No students yet</p> : (
                      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-[#586478] md:grid-cols-4">
                        <span>{c.students} {c.students === 1 ? "student" : "students"}</span>
                        <span>{c.lastDate ? `${c.present} of ${c.marked} present, ${shortDate(c.lastDate)}` : "No attendance yet"}</span>
                        <span>{c.average === null ? "No marks yet" : `${c.average}% average marks`}</span>
                        <span>{c.needHelp} need help</span>
                      </div>
                    )}
                    {c.drafts > 0 || c.toTalk > 0 ? (
                      <p className="mt-2 text-sm font-medium text-[#8a5200]">
                        {[c.drafts > 0 ? `${c.drafts} ${c.drafts === 1 ? "message waits" : "messages wait"} for the teacher` : "", c.toTalk > 0 ? `${c.toTalk} ${c.toTalk === 1 ? "parent wants" : "parents want"} to talk` : ""].filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-[16px] border border-[#e2e6ee] p-5">
            <h2 className="text-[19px] font-semibold text-[#131f35]">Students at risk</h2>
            <p className="mt-1 text-sm text-[#586478]">Low attendance and a weak topic</p>
            <ul className="mt-4 space-y-3">
              {atRisk.length === 0 ? <li className="text-sm text-[#586478]">None</li> : null}
              {atRisk.slice(0, AT_RISK_SHOWN).map((s) => (
                <li key={s.id}>
                  <Link href={`/school/students/${s.id}`} className="text-sm font-medium text-[#1957d2] hover:underline">{s.name}</Link>
                  <p className="mt-0.5 text-xs text-[#586478]">{s.className}, weak in {s.topic}</p>
                </li>
              ))}
              {atRisk.length > AT_RISK_SHOWN ? <li className="text-sm text-[#586478]">and {atRisk.length - AT_RISK_SHOWN} more</li> : null}
            </ul>
          </section>
          <section className="rounded-[16px] border border-[#e2e6ee] p-5">
            <h2 className="text-[19px] font-semibold text-[#131f35]">Weakest topics</h2>
            <ul className="mt-4 space-y-3">
              {weakTopics.length === 0 ? <li className="text-sm text-[#586478]">None</li> : null}
              {weakTopics.map((t) => (
                <li key={`${t.subject}-${t.topic}`}>
                  <p className="text-sm font-medium text-[#131f35]">{t.topic}, {t.subject}</p>
                  <p className="mt-0.5 text-xs text-[#586478]">{t.students} {t.students === 1 ? "student" : "students"} below 50%, {t.classes.join(", ")}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function OverviewPage() {
  return <Suspense fallback={<LoadingCards />}><OverviewData /></Suspense>;
}
