import type { Day, Lang } from "@/lib/types";

const WEEKDAYS = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ur: ["پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ", "اتوار"],
};
const STATUS = {
  en: { present: "Present", absent: "Absent", leave: "Leave" },
  ur: { present: "حاضر", absent: "غیر حاضر", leave: "چھٹی" },
};
const DAY_COLOUR = {
  present: "bg-[#e6efff] text-[#1448b0]",
  absent: "bg-[#b02a2d] text-white",
  leave: "bg-[#e9b45c] text-[#131f35]",
};
const DAY_MS = 86_400_000;

const parse = (date: string) => new Date(`${date}T00:00:00Z`);
/** 0 is Monday. */
const weekday = (date: string) => (parse(date).getUTCDay() + 6) % 7;

export function dayMonth(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(parse(date));
}

/** Each day under its own weekday, also after a holiday. Saturday and Sunday show only if the school was open. */
export function AttendanceCalendar({ days, language = "en", showDateRange = false }: { days: Day[]; language?: Lang; showDateRange?: boolean }) {
  if (days.length === 0) return <p className="text-sm text-[#586478]">{language === "ur" ? "ابھی حاضری نہیں لگی۔" : "No attendance yet."}</p>;

  const columns = Math.max(5, ...days.map((day) => weekday(day.date) + 1));
  const weeks = new Map<number, (Day | undefined)[]>();
  for (const day of days) {
    const monday = parse(day.date).getTime() - weekday(day.date) * DAY_MS;
    const week = weeks.get(monday) ?? Array<Day | undefined>(columns).fill(undefined);
    week[weekday(day.date)] = day;
    weeks.set(monday, week);
  }
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

  return (
    <div dir={language === "ur" ? "rtl" : "ltr"} lang={language} className={language === "ur" ? "font-urdu leading-[2.2]" : ""}>
      <div aria-hidden="true" style={grid} className="grid gap-2 text-center text-xs text-[#586478]">
        {WEEKDAYS[language].slice(0, columns).map((name) => <span key={name}>{name}</span>)}
      </div>
      <div className="mt-2 space-y-2">
        {[...weeks].map(([monday, week]) => (
          <div key={monday} style={grid} className="grid gap-2">
            {week.map((day, index) => day ? (
              <span
                key={day.date}
                role="img"
                aria-label={`${dayMonth(day.date)}: ${STATUS[language][day.status]}`}
                className={`flex aspect-square max-h-[62px] w-full items-center justify-center rounded-[10px] font-sans text-sm font-medium ${DAY_COLOUR[day.status]}`}
              >
                {parse(day.date).getUTCDate()}
              </span>
            ) : <span key={index} />)}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#586478]">
        {([["present", "bg-[#c4d8fd]"], ["absent", "bg-[#b02a2d]"], ["leave", "bg-[#e9b45c]"]] as const).map(([status, colour]) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <i aria-hidden="true" className={`size-2.5 rounded-[2px] ${colour}`} />
            {STATUS[language][status]}
          </span>
        ))}
      </div>
      {showDateRange ? <p className="mt-3 text-xs text-[#586478]" dir="ltr">{dayMonth(days[0].date)} to {dayMonth(days[days.length - 1].date)}</p> : null}
    </div>
  );
}
