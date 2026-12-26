import { SUBJECT_URDU } from "@/lib/subjects";
import { DAYS, DAYS_URDU, showTime, type Timetable } from "@/lib/timetable";
import type { Lang } from "@/lib/types";

/** The week of one class. Days without any lesson are left out. */
export function TimetableView({ timetable, language = "en" }: { timetable: Timetable; language?: Lang }) {
  const urdu = language === "ur";
  const days = DAYS.map((_, i) => i).filter((day) => timetable.some((p) => !p.isBreak && p.subjects[day]));
  if (days.length === 0) return <p className="text-sm text-[#586478]">{urdu ? "ابھی ٹائم ٹیبل نہیں بنا۔" : "No timetable yet."}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] border-collapse text-[14px]">
        <thead>
          <tr className="text-[#586478]">
            <th scope="col" className="border-b border-[#e2e6ee] p-2 text-start font-medium">{urdu ? "وقت" : "Time"}</th>
            {days.map((day) => <th key={day} scope="col" className="border-b border-[#e2e6ee] p-2 text-start font-medium">{urdu ? DAYS_URDU[day] : DAYS[day]}</th>)}
          </tr>
        </thead>
        <tbody>
          {timetable.map((p) => (
            <tr key={p.start} className={p.isBreak ? "bg-[#f7f9fd] text-[#586478]" : ""}>
              <th scope="row" className="whitespace-nowrap border-b border-[#e2e6ee] p-2 text-start font-normal text-[#586478]"><bdi dir="ltr" className="font-sans">{showTime(p.start)} to {showTime(p.end)}</bdi></th>
              {p.isBreak
                ? <td colSpan={days.length} className="border-b border-[#e2e6ee] p-2">{urdu ? "وقفہ" : "Break"}</td>
                : days.map((day) => {
                    const subject = p.subjects[day];
                    return <td key={day} className="border-b border-[#e2e6ee] p-2 font-medium">{subject ? (urdu ? SUBJECT_URDU[subject] : subject) : "—"}</td>;
                  })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
