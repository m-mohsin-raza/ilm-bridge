import { PageTitle } from "@/components/icon-tile";
import { School } from "lucide-react";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TimetableView } from "@/components/timetable-view";
import { StatusTag } from "@/components/status-tag";
import { attendancePercent } from "@/lib/calculate";
import { getSchoolClass } from "@/lib/data";
import { BUTTON_LINK, TEXT_BUTTON } from "../../form-parts";
import { LoadingCards } from "../../loading-cards";

async function ClassData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getSchoolClass(id);
  if (!item) notFound();
  const marked = item.students.filter((s) => s.days.some((day) => day.date === item.lastDate)).length;

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <Link href="/school" className="text-[15px] font-medium text-[#1957d2] hover:underline">All classes</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle icon={School} tone="green">{item.name}</PageTitle>
          <p className="mt-2 text-sm text-[#586478]">
            Class teacher: {item.teacherName ?? "nobody yet"}.{item.room ? ` Room: ${item.room}.` : ""} {item.lastDate ? `${item.presentCount} of ${marked} present on ${item.lastDate.split("-").reverse().join("/")}.` : "No attendance yet."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href={`/school/classes/${id}/attendance`} className={TEXT_BUTTON}>Monthly attendance</Link>
          <Link href={`/school/students/import?class=${id}`} className={TEXT_BUTTON}>Add many from a file</Link>
          <Link href={`/school/students/new?class=${id}`} className={BUTTON_LINK}>Add student</Link>
        </div>
      </div>

      {item.students.length === 0 ? <p className="rounded-[16px] border border-[#e2e6ee] p-6 text-[15px] text-[#586478]">No students in this class yet.</p> : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="divide-y divide-[#e2e6ee] self-start rounded-[16px] border border-[#e2e6ee]">
            {item.students.map((s) => (
              <li key={s.id}>
                <Link href={`/school/students/${s.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-[#f7f9fd] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_110px_90px_110px]">
                  <span className="truncate font-medium text-[#131f35]">{s.rollNo}. {s.name}</span>
                  <span className="order-3 truncate text-sm text-[#586478] md:order-none">{s.weakTopics[0] ? `Weak in ${s.weakTopics[0].topic}` : "No weak topic"}</span>
                  <span className="hidden text-sm text-[#586478] md:block">{s.days.length > 0 ? `${attendancePercent(s.days)}% present` : "—"}</span>
                  <span className="hidden text-sm text-[#586478] md:block">{s.average === null ? "No marks" : `${s.average}% marks`}</span>
                  <span className="justify-self-end"><StatusTag status={s.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
          <section className="self-start rounded-[16px] border border-[#e2e6ee] p-5">
            <h2 className="text-[19px] font-semibold text-[#131f35]">Weakest topics</h2>
            <p className="mt-1 text-sm text-[#586478]">Students below 50%</p>
            <ul className="mt-4 space-y-3">
              {item.weakestTopics.length === 0 ? <li className="text-sm text-[#586478]">None</li> : null}
              {item.weakestTopics.map((t) => (
                <li key={`${t.subject}-${t.topic}`}>
                  <p className="text-sm font-medium text-[#131f35]">{t.topic}, {t.subject}</p>
                  <p className="mt-0.5 text-xs text-[#586478]">{t.students.join(", ")}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <section className="mt-10">
        <h2 className="mb-3 text-[19px] font-semibold text-[#131f35]">Timetable</h2>
        <TimetableView timetable={item.timetable} />
      </section>
    </main>
  );
}

export default function SchoolClassPage({ params }: PageProps<"/school/classes/[id]">) {
  return <Suspense fallback={<LoadingCards />}><ClassData params={params} /></Suspense>;
}
