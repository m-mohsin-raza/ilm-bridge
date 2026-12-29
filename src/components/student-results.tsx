import { IconTile } from "@/components/icon-tile";
import { BookOpen, CalendarCheck } from "lucide-react";
import { AttendanceCalendar } from "@/components/attendance-calendar";
import { TopicProgressBar } from "@/components/topic-progress-bar";
import type { StudentPage } from "@/lib/types";

/** Marks and attendance of one student, for teachers and the school. */
export function StudentResults({ student }: { student: StudentPage }) {
  const presentDays = student.days.filter((day) => day.status === "present").length;
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_340px] md:gap-10">
      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-3 text-[19px] font-semibold text-[#131f35]"><IconTile icon={BookOpen} tone="blue" />Marks by topic</h2>
          <p className="text-sm text-[#586478]">Average {student.average === null ? "—" : `${student.average}%`}</p>
        </div>
        <div className="space-y-5">
          {student.topics.length === 0 ? <p className="text-sm text-[#586478]">No marks yet.</p> : null}
          {student.topics.map((topic) => <TopicProgressBar key={`${topic.subject}-${topic.topic}`} topic={topic} />)}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-3 text-[19px] font-semibold text-[#131f35]"><IconTile icon={CalendarCheck} tone="green" />Attendance</h2>
          <p className="text-sm text-[#586478]">{presentDays} of {student.days.length} days</p>
        </div>
        <AttendanceCalendar days={student.days} showDateRange />
      </section>
    </div>
  );
}
