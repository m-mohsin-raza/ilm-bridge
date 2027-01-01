import { PageTitle } from "@/components/icon-tile";
import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, CalendarCheck, Clock, GraduationCap, IdCard, LayoutDashboard, LifeBuoy, ListTodo, School, TrendingUp, TriangleAlert, Users, Wallet } from "lucide-react";
import { ColumnChart, TrendChart, type ChartPoint } from "@/components/charts";
import { AsTable, BarList, Card, Empty, StatTiles, StatusBar, StatusLegend, type Stat } from "@/components/dashboard";
import { Avatar } from "@/components/avatar";
import { ComingUp } from "@/components/coming-up";
import { requireAdmin } from "@/lib/auth";
import { closedOn } from "@/lib/calendar";
import { getCalendar, getFees, getOverview, getSchool, getWaiting } from "@/lib/data";
import { rupees } from "@/lib/fees";
import { longDate, shortDate } from "@/lib/messages";
import { ABOUT_POSITION, POSITIONS } from "@/lib/positions";
import { staffRows } from "@/lib/staff";
import { LoadingCards } from "../loading-cards";

const AT_RISK_SHOWN = 5;
const LINK = "shrink-0 text-sm font-medium text-[#1957d2] hover:underline";
const ACTION = "inline-flex h-[42px] items-center rounded-[10px] border border-[#cdd3df] bg-white px-4 text-sm font-semibold text-[#131f35] hover:border-[#1957d2]";
const short = (name: string) => name.replace(/^Class /, "");
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

async function OverviewData() {
  const [me, overview, school, { fees, today: date }, { requests, staffLeave, admissions }, { events }] = await Promise.all([requireAdmin(), getOverview(), getSchool(), getFees(), getWaiting(), getCalendar("school")]);
  const { students, today, average, needHelp, classes, atRisk, weakTopics, trend, subjects } = overview;
  const staff = staffRows(school);
  const active = staff.filter((s) => s.active);
  const unpaid = fees.filter((f) => !f.paidOn && f.status === "active");
  const lastDay = trend.at(-1);
  const closed = closedOn(events, date);

  const stats: Stat[] = [
    { label: "Students", value: String(students), note: `in ${count(classes.length, "class", "classes")}`, icon: GraduationCap, tone: "navy", href: "/school/students" },
    { label: "Staff", value: String(active.length), note: `${active.filter((s) => s.jobs.length > 0).length} have a class or subject`, icon: IdCard, tone: "amber", href: "/school/teachers" },
    {
      label: "Present today", icon: CalendarCheck, tone: "green",
      value: today.classesMarked > 0 ? `${today.present} of ${today.marked}` : "—",
      note: today.classesMarked > 0 ? `${today.classesMarked} of ${classes.length} classes took attendance` : closed ? `No school today: ${closed}` : lastDay ? `${lastDay.percent}% on ${shortDate(lastDay.date)}, the last day taken` : "No attendance yet",
    },
    { label: "Average marks", value: average === null ? "—" : `${average}%`, note: "of all students", icon: TrendingUp, tone: "blue" },
    { label: "Need help", value: String(needHelp), note: "low attendance or a weak topic", icon: LifeBuoy, tone: "red", href: "/school/students/need-help" },
    { label: "Unpaid fees", value: unpaid.length === 0 ? "None" : `Rs ${rupees(unpaid.reduce((sum, f) => sum + f.left, 0))}`, note: unpaid.length === 0 ? "Nothing to collect" : `${unpaid.length} unpaid, ${unpaid.filter((f) => f.dueDate < date).length} late`, icon: Wallet, tone: "amber", href: "/school/fees" },
  ];

  const drafts = classes.reduce((sum, c) => sum + c.drafts, 0);
  const toTalk = classes.reduce((sum, c) => sum + c.toTalk, 0);
  const noTeacher = school.classes.filter((c) => !c.classTeacher);
  const todo = [
    ...(requests > 0 ? [{ text: `${count(requests, "request", "requests")} from teachers about students`, href: "/school/requests" }] : []),
    ...(admissions > 0 ? [{ text: count(admissions, "new admission form", "new admission forms"), href: "/school/admissions" }] : []),
    ...(staffLeave > 0 ? [{ text: `${count(staffLeave, "leave request", "leave requests")} from the staff`, href: "/school/staff-day" }] : []),
    ...(!closed && today.classesMarked < classes.length ? [{ text: `${count(classes.length - today.classesMarked, "class has", "classes have")} no attendance today`, href: "/school" }] : []),
    ...(noTeacher.length > 0 ? [{ text: `${noTeacher.map((c) => c.name).join(", ")} ${noTeacher.length === 1 ? "has" : "have"} no class teacher`, href: "/school" }] : []),
    ...(toTalk > 0 ? [{ text: `${count(toTalk, "parent wants", "parents want")} to talk to a teacher`, href: null }] : []),
    ...(drafts > 0 ? [{ text: `${count(drafts, "message waits", "messages wait")} for a teacher to approve`, href: null }] : []),
  ];

  const sizes: ChartPoint[] = classes.map((c) => ({ label: short(c.name), value: c.students, note: c.teacherName ? `Class teacher: ${c.teacherName}` : "No class teacher" }));
  const marks: ChartPoint[] = classes.flatMap((c) => (c.average === null ? [] : [{ label: short(c.name), value: c.average, note: count(c.students, "student") }]));
  const days: ChartPoint[] = trend.map((d) => ({ label: shortDate(d.date), value: d.percent, note: `${d.present} of ${d.marked} present` }));
  const roles: ChartPoint[] = POSITIONS.flatMap((p) => {
    const value = active.filter((s) => s.position === p).length;
    return value > 0 ? [{ label: ABOUT_POSITION[p].label, value }] : [];
  });
  const lessons: ChartPoint[] = active.filter((s) => s.lessons > 0).sort((a, b) => b.lessons - a.lessons).slice(0, 10).map((s) => ({ label: s.name, value: s.lessons, note: s.title }));

  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1400px] space-y-4 md:space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageTitle icon={LayoutDashboard} tone="blue">Dashboard</PageTitle>
            <p className="mt-1 text-[15px] text-[#586478]">Assalam-o-Alaikum, {me.name}. {longDate(date, "en")}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {classes.length > 0 ? <Link href="/school/students/new" className={ACTION}>Add student</Link> : null}
            <Link href="/school/teachers?add=1" className={ACTION}>Add staff</Link>
            <Link href="/school/notices" className={ACTION}>Send a notice</Link>
          </div>
        </header>

        <StatTiles stats={stats} />

        <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4 md:space-y-5">
          <Card title="Attendance" icon={CalendarCheck} tone="green" note={`Students present on the last ${days.length || ""} school days, all classes`}>
            {days.length < 2 ? <Empty>The line appears after two days of attendance.</Empty> : <><TrendChart data={days} label="Attendance" tone="green" /><AsTable data={days} unit="%" head={["Day", "Present"]} /></>}
          </Card>
          <ComingUp events={events} today={date} href="/school/calendar" />
          </div>
          <div className="space-y-4 md:space-y-5">
            <Card title="To do" icon={ListTodo} tone="amber">
              {todo.length === 0 ? <Empty>Nothing is waiting. Every class took attendance today.</Empty> : (
                <ul className="divide-y divide-[#e2e6ee]">
                  {todo.map((t) => <li key={t.text} className="flex items-start justify-between gap-3 py-3 text-[15px] text-[#131f35] first:pt-0">{t.text}{t.href ? <Link href={t.href} className={LINK}>Open</Link> : null}</li>)}
                </ul>
              )}
            </Card>
            <Card title="Students at risk" icon={TriangleAlert} tone="red" note="Low attendance and a weak topic">
              {atRisk.length === 0 ? <Empty>None</Empty> : (
                <ul className="divide-y divide-[#e2e6ee]">
                  {atRisk.slice(0, AT_RISK_SHOWN).map((s) => (
                    <li key={s.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm first:pt-0">
                      <Link href={`/school/students/${s.id}`} className="font-medium text-[#1957d2] hover:underline">{s.name}</Link>
                      <span className="text-right text-[#586478]">{s.className}, weak in {s.topic}</span>
                    </li>
                  ))}
                  {atRisk.length > AT_RISK_SHOWN ? <li className="pt-2.5"><Link href="/school/students/need-help?show=at_risk" className={LINK}>See all {atRisk.length}</Link></li> : null}
                </ul>
              )}
            </Card>
          </div>
        </div>

        <div className="grid gap-4 md:gap-5 xl:grid-cols-2">
          <Card title="Students in each class" icon={GraduationCap} tone="navy" action={<Link href="/school" className={LINK}>All classes</Link>}>
            {classes.length === 0 ? <Empty>Add your first class on the Classes page.</Empty> : <><ColumnChart data={sizes} label="Students in each class" tone="navy" /><AsTable data={sizes} head={["Class", "Students"]} /></>}
          </Card>
          <Card title="Average marks of each class" icon={TrendingUp} note="Out of 100%">
            {marks.length === 0 ? <Empty>No marks yet.</Empty> : <><ColumnChart data={marks} label="Average marks of each class" unit="%" max={100} height={208} /><AsTable data={marks} unit="%" head={["Class", "Average"]} /></>}
          </Card>
        </div>

        <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card title="How the classes are doing" icon={School} tone="green" action={<StatusLegend />}>
            {classes.length === 0 ? <Empty>No classes yet.</Empty> : (
              <ul className="divide-y divide-[#e2e6ee]">
                {classes.map((c) => (
                  <li key={c.id}>
                    <Link href={`/school/classes/${c.id}`} className="-mx-2 grid items-center gap-x-5 gap-y-2 rounded-[10px] px-2 py-3 hover:bg-[#f7f9fd] md:grid-cols-[150px_minmax(0,1fr)_230px]">
                      <span><span className="block font-semibold text-[#131f35]">{c.name}</span><span className="block truncate text-[13px] text-[#586478]">{c.teacherName ?? "No class teacher"}</span></span>
                      {c.students === 0 ? <span className="text-sm text-[#586478]">No students yet</span> : <StatusBar counts={{ atRisk: c.atRisk, needHelp: c.needHelp - c.atRisk, onTrack: c.students - c.needHelp }} />}
                      <span className="text-[13px] text-[#586478]">{c.students === 0 ? "" : [`${c.needHelp} of ${c.students} need help`, c.lastDate ? `${c.present} of ${c.marked} present on ${shortDate(c.lastDate)}` : "No attendance yet"].join(". ")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="space-y-4 md:space-y-5">
            <Card title="Marks by subject" icon={BookOpen} note="All classes together">
              {subjects.length === 0 ? <Empty>No marks yet.</Empty> : <BarList data={subjects.map((s) => ({ label: s.subject, value: s.percent }))} unit="%" max={100} />}
            </Card>
            <Card title="Weakest topics" icon={LifeBuoy} tone="red" note="Students below 50%">
              {weakTopics.length === 0 ? <Empty>None</Empty> : <BarList data={weakTopics.map((t) => ({ label: `${t.topic}, ${t.subject} (${t.classes.map(short).join(", ")})`, value: t.students }))} tone="red" />}
            </Card>
          </div>
        </div>

        <div className="grid gap-4 md:gap-5 xl:grid-cols-2">
          <Card title="Staff by position" icon={Users} tone="amber">{roles.length === 0 ? <Empty>No staff yet.</Empty> : <BarList data={roles} tone="amber" />}</Card>
          <Card title="Lessons in a week" icon={Clock} tone="navy" note={active.filter((s) => s.lessons > 0).length > 10 ? "The 10 teachers with the most lessons" : "From the timetables"}>{lessons.length === 0 ? <Empty>Add a timetable to a class to see who teaches how much.</Empty> : <BarList data={lessons} tone="navy" />}</Card>
        </div>

        <Card title="Staff and responsibilities" icon={IdCard} tone="amber" action={<Link href="/school/teachers" className={LINK}>Manage staff</Link>}>
          {staff.length === 0 ? <Empty>Add the first person on the Staff page.</Empty> : (
            <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {staff.map((s) => (
                <li key={s.id} className="flex gap-3 rounded-[12px] bg-[#f7f9fd] p-4">
                  <Avatar name={s.name} photo={s.photo} className="size-12 bg-[#ffeed3] text-sm text-[#8d5406]" />
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold text-[#131f35]">{s.name}{s.active ? "" : " (turned off)"}</span>
                    <span className="block font-medium text-[#1448b0]">{s.title}</span>
                    {s.responsibilities ? <span className="mt-1 block text-[#131f35]">{s.responsibilities}</span> : null}
                    <span className="mt-1 block text-[#586478]">{s.jobs.length > 0 ? s.jobs.join(". ") : ABOUT_POSITION[s.position].can}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}

export default function OverviewPage() {
  return <Suspense fallback={<LoadingCards />}><OverviewData /></Suspense>;
}
