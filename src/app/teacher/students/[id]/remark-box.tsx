"use client";

import { useState } from "react";
import { ErrorText } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { writeRemark } from "@/lib/class-actions";
import { fullDate } from "@/lib/messages";
import { MAX_REMARK, YEAR, type Remark } from "@/lib/remarks";

/** The class teacher's remark on the report card of the year. */
export function RemarkBox({ studentId, remark }: { studentId: string; remark: Remark | null }) {
  const [body, setBody] = useState(remark?.body ?? "");
  const { error, isPending, save } = useSave();
  return (
    <section className="mt-8 rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#131f35]"><label htmlFor="remark">Remark for the report card</label></h2>
      <p className="mt-1 text-sm text-[#586478]">Parents read it on the report card.{remark ? ` Last written by ${remark.teacherName}, ${fullDate(remark.date)}.` : ""}</p>
      <Textarea id="remark" dir="auto" maxLength={MAX_REMARK} disabled={isPending} placeholder="Works hard and helps others. Needs more practice in fractions." value={body} onChange={(e) => setBody(e.target.value)} className="mt-4 min-h-[84px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" />
      <ErrorText>{error}</ErrorText>
      <Button type="button" disabled={isPending || body.trim() === (remark?.body ?? "")} onClick={() => save(() => writeRemark(studentId, YEAR, body), body.trim() ? "Remark saved" : "Remark removed")} className="mt-3 h-[42px] rounded-[10px] px-5">{isPending ? "Saving..." : "Save remark"}</Button>
    </section>
  );
}
