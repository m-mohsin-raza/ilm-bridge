"use client";

import { useState } from "react";
import type { ParentMeetings, Slot } from "@/lib/meetings";
import { longDate } from "@/lib/messages";
import { bookMeeting, cancelMeeting } from "@/lib/parent-actions";
import { showTime } from "@/lib/timetable";
import type { Lang } from "@/lib/types";

const TEXT = {
  en: { mine: "Your time with the teacher", cancel: "Cancel this time", choose: "Choose a time to meet the teacher", taken: "Somebody was faster. Please choose another time.", already: "You already have a time on this day.", failed: "It was not saved. Please try again.", saving: "Saving..." },
  ur: { mine: "ٹیچر سے ملاقات کا وقت", cancel: "یہ وقت منسوخ کریں", choose: "ٹیچر سے ملنے کا وقت چنیں", taken: "یہ وقت کسی اور نے لے لیا۔ دوسرا وقت چنیں۔", already: "اس دن کے لیے آپ کا وقت پہلے سے طے ہے۔", failed: "محفوظ نہیں ہوا۔ دوبارہ کوشش کریں۔", saving: "محفوظ ہو رہا ہے..." },
};
const Time = ({ slot }: { slot: Slot }) => <bdi dir="ltr" className="font-sans">{showTime(slot.start)}</bdi>;

/** preview: the teacher or the school is only looking. */
export function MeetingTimes({ token, meetings: { mine, free }, language, preview }: { token: string; meetings: ParentMeetings; language: Lang; preview: boolean }) {
  const [state, setState] = useState<"ready" | "saving" | "taken" | "already" | "failed">("ready");
  const text = TEXT[language];
  const busy = preview || state === "saving";
  const days = [...new Set(free.map((s) => s.date))].filter((day) => !mine.some((s) => s.date === day));

  async function run(action: () => Promise<"booked" | "taken" | "already" | "failed" | "cancelled">) {
    setState("saving");
    const result = await action().catch(() => "failed" as const);
    setState(result === "booked" || result === "cancelled" ? "ready" : result);
  }
  return (
    <div className="text-[15px]">
      {mine.map((s) => (
        <div key={s.id} className="mt-3 rounded-[12px] bg-[#e1f7e7] p-4">
          <p>{text.mine}</p>
          <p className="text-[17px] font-bold">{longDate(s.date, language)}{language === "ur" ? "، " : ", "}<Time slot={s} /></p>
          <button type="button" disabled={busy} onClick={() => run(() => cancelMeeting(token, s.id))} className="mt-1 font-medium text-[#b02a2d] underline disabled:opacity-60">{text.cancel}</button>
        </div>
      ))}
      {days.map((day) => (
        <div key={day} className="mt-3">
          <p>{text.choose}</p>
          <p className="font-medium">{longDate(day, language)}</p>
          <div className="mt-2 flex flex-wrap gap-2">{free.filter((s) => s.date === day).map((s) => <button key={s.id} type="button" disabled={busy} onClick={() => run(() => bookMeeting(token, s.id))} className="min-h-[42px] rounded-[10px] border border-[#8e9ab0] px-3 font-medium disabled:opacity-60"><Time slot={s} /></button>)}</div>
        </div>
      ))}
      <p role="status" className="text-[#b02a2d]">{state === "ready" ? "" : text[state]}</p>
    </div>
  );
}
