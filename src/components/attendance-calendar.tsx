import type { Day } from "@/lib/types";
import type { Lang } from "@/lib/types";

const englishWeekdays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const urduWeekdays = ["پیر", "منگل", "بدھ", "جمعرات", "جمعہ"];

function formatDayMonth(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(date);
}

export function AttendanceCalendar({ days, language = "en", showDateRange }: { days: Day[]; language?: Lang; showDateRange?: boolean }) {
  const isUrdu = language === "ur";
  const weekdays = isUrdu ? urduWeekdays : englishWeekdays;
  const showRange = showDateRange ?? !isUrdu;
  const weeks = Array.from({ length: Math.ceil(days.length / 5) }, (_, index) => days.slice(index * 5, index * 5 + 5));
  const hasLeave = days.some((day) => day.status === "leave");
  const firstDay = days[0]?.date;
  const lastDay = days.at(-1)?.date;

  return (
    <div dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={isUrdu ? "font-urdu leading-[2.2]" : ""}>
      <div className="grid grid-cols-5 gap-2 text-center text-xs text-[#586478]">
        {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
      </div>
      <div className="mt-2 space-y-2">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-5 gap-2">
            {week.map((day) => {
              const dayNumber = new Date(`${day.date}T00:00:00Z`).getUTCDate();
              const translatedStatus = isUrdu
                ? day.status === "present" ? "حاضر" : day.status === "absent" ? "غیر حاضر" : "چھٹی"
                : day.status;
              const dayColor = day.status === "present"
                ? "bg-[#e6efff] text-[#1448b0]"
                : day.status === "absent"
                  ? "bg-[#b02a2d] text-white"
                  : "bg-[#e9b45c] text-[#131f35]";
              return (
                <span
                  key={day.date}
                  aria-label={`${formatDayMonth(day.date)}: ${translatedStatus}`}
                  className={`flex aspect-square items-center justify-center rounded-[10px] text-sm font-medium ${dayColor}`}
                >
                  {dayNumber}
                </span>
              );
            })}
            {week.length < 5 ? Array.from({ length: 5 - week.length }, (_, index) => <span key={`blank-${index}`} />) : null}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#586478]">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-[2px] bg-[#c4d8fd]" />{isUrdu ? "حاضر" : "Present"}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-[2px] bg-[#b02a2d]" />{isUrdu ? "غیر حاضر" : "Absent"}</span>
        {hasLeave ? <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-[2px] bg-[#e9b45c]" />{isUrdu ? "چھٹی" : "Leave"}</span> : null}
      </div>
      {showRange && firstDay && lastDay ? <p className="mt-3 text-xs text-[#586478]" dir="ltr">{formatDayMonth(firstDay)} to {formatDayMonth(lastDay)}</p> : null}
    </div>
  );
}
