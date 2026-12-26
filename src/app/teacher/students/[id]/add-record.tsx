"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addAttendance, addMark } from "@/lib/actions";
import type { Subject } from "@/lib/subjects";
import type { Attendance, ScanForm } from "@/lib/types";

const BOX = "h-[50px] w-full rounded-[10px] bg-white px-3 text-base";
const STATUSES: { value: Attendance; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "leave", label: "Leave" },
];

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className="text-sm text-[#131f35]">{label}</Label>
      {children}
    </div>
  );
}

type Props = { studentId: string; studentName: string; scanForm: ScanForm };

/** Marks or attendance for one student, without a photo. Good for a new student, or one who was missed. */
export function AddRecord({ studentId, studentName, scanForm }: Props) {
  const [open, setOpen] = useState<"marks" | "attendance" | null>(null);
  const [mark, setMark] = useState<{ subject: string; topic: string; obtained: string; total: string; date: string }>({ subject: scanForm.subjects[0] ?? "", topic: "", obtained: "", total: "10", date: scanForm.today });
  const [day, setDay] = useState<{ date: string; status: Attendance }>({ date: scanForm.today, status: "present" });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Marks belong to the subject teacher, attendance to the class teacher.
  const kinds = [...(scanForm.subjects.length > 0 ? ["marks" as const] : []), ...(scanForm.canTakeAttendance ? ["attendance" as const] : [])];

  function show(next: "marks" | "attendance") {
    setError(null);
    setOpen((current) => (current === next ? null : next));
  }

  function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (open === "marks") {
      const obtained = Number(mark.obtained);
      const total = Number(mark.total);
      if (!mark.topic.trim()) return setError("Type the topic, for example Fractions.");
      if (!(total > 0 && total <= 1000)) return setError("Total marks must be from 1 to 1000.");
      if (mark.obtained.trim() === "" || !(obtained >= 0 && obtained <= total)) return setError(`Marks must be from 0 to ${total}.`);
    }
    const date = open === "marks" ? mark.date : day.date;
    if (!date || date > scanForm.today) return setError("Choose today or an earlier date.");

    startTransition(async () => {
      try {
        const problem = open === "marks"
          ? await addMark(
              studentId,
              { kind: "marks", subject: mark.subject as Subject, topic: mark.topic.trim(), total: Number(mark.total), date: mark.date },
              Number(mark.obtained),
            )
          : await addAttendance(studentId, day.date, day.status);
        if (problem) return setError(problem);
        toast.success(open === "marks" ? `Marks saved for ${studentName}` : `Attendance saved for ${studentName}`);
        if (open === "marks") setMark((current) => ({ ...current, topic: "", obtained: "" }));
        setOpen(null);
      } catch {
        setError("It was not saved. Check your internet and try again.");
      }
    });
  }

  return (
    <section aria-label="Add marks or attendance" className="mb-6">
      <div className="flex gap-3">
        {kinds.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            aria-expanded={open === kind}
            disabled={isPending}
            onClick={() => show(kind)}
            className={`h-[46px] flex-1 rounded-[10px] px-5 md:flex-none ${open === kind ? "border-[#1957d2] text-[#1957d2]" : ""}`}
          >
            {kind === "marks" ? "Add marks" : "Add attendance"}
          </Button>
        ))}
      </div>

      {open ? (
        <form onSubmit={save} noValidate className="mt-4 max-w-[760px] rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
          <h2 className="text-lg font-semibold text-[#131f35]">{open === "marks" ? "Add marks" : "Add attendance"}</h2>
          <fieldset disabled={isPending} className="mt-4">
            {open === "marks" ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="record-subject" label="Subject">
                  <select
                    id="record-subject"
                    value={mark.subject}
                    onChange={(e) => setMark({ ...mark, subject: e.target.value, topic: "" })}
                    className={`${BOX} border border-input text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20`}
                  >
                    {scanForm.subjects.map((subject) => <option key={subject}>{subject}</option>)}
                  </select>
                </Field>
                <Field id="record-topic" label="Topic">
                  <Input id="record-topic" list="record-topics" maxLength={80} placeholder="Type or choose a topic" value={mark.topic} onChange={(e) => setMark({ ...mark, topic: e.target.value })} className={BOX} />
                  <datalist id="record-topics">
                    {scanForm.topics.filter((t) => t.subject === mark.subject).map((t) => <option key={t.topic} value={t.topic} />)}
                  </datalist>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="record-obtained" label="Marks">
                    <Input id="record-obtained" type="number" min="0" inputMode="decimal" value={mark.obtained} onChange={(e) => setMark({ ...mark, obtained: e.target.value })} className={BOX} />
                  </Field>
                  <Field id="record-total" label="Out of">
                    <Input id="record-total" type="number" min="1" max="1000" inputMode="numeric" value={mark.total} onChange={(e) => setMark({ ...mark, total: e.target.value })} className={BOX} />
                  </Field>
                </div>
                <Field id="record-date" label="Quiz date">
                  <Input id="record-date" type="date" max={scanForm.today} value={mark.date} onChange={(e) => setMark({ ...mark, date: e.target.value })} className={BOX} />
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="record-day" label="Date">
                  <Input id="record-day" type="date" max={scanForm.today} value={day.date} onChange={(e) => setDay({ ...day, date: e.target.value })} className={BOX} />
                </Field>
                <div className="space-y-2">
                  <p id="record-status" className="text-sm font-medium text-[#131f35]">Status</p>
                  <div role="group" aria-labelledby="record-status" className="flex h-[50px] rounded-[10px] bg-[#f1f3f6] p-1">
                    {STATUSES.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={day.status === value}
                        onClick={() => setDay({ ...day, status: value })}
                        className={`flex-1 rounded-[8px] text-sm font-medium ${day.status === value ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478] hover:text-[#131f35]"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-[#586478]">Saving the same {open === "marks" ? "quiz" : "day"} again corrects it.</p>
            {error ? <p role="alert" className="mt-3 rounded-[10px] bg-[#feebe9] p-3 text-[15px] text-[#b02a2d]">{error}</p> : null}
            <div className="mt-4 flex gap-3">
              <Button type="submit" className="h-[46px] rounded-[10px] px-6">
                {isPending ? "Saving..." : open === "marks" ? "Save marks" : "Save attendance"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(null)} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
            </div>
          </fieldset>
        </form>
      ) : null}
    </section>
  );
}
