"use client";

import { PageTitle } from "@/components/icon-tile";
import { GraduationCap } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import type { School } from "@/lib/school";
import { addStudents } from "@/lib/school-actions";
import { rowProblems, type StudentDraft } from "@/lib/student-list";
import type { SchoolStudent } from "@/lib/student-profile";
import type { Lang } from "@/lib/types";
import { ErrorText, Field, Select } from "../../form-parts";
import { StudentFile } from "../../student-file";
import { useSave } from "../../use-save";

/** Adds many students to one class from a file. */
export function ImportView({ classes, students, first }: { classes: School["classes"]; students: SchoolStudent[]; first: string }) {
  const router = useRouter();
  const [classId, setClassId] = useState(first);
  const [rows, setRows] = useState<StudentDraft[]>([]);
  const [language, setLanguage] = useState<Lang>("ur");
  const [reading, setReading] = useState(false);
  const [done, setDone] = useState(false);
  const { error, isPending, save } = useSave();
  const taken = useMemo(() => new Map(students.filter((s) => s.classId === classId).map((s) => [s.rollNo, s.name])), [students, classId]);
  const wrong = rowProblems(rows, taken).filter(Boolean).length;
  useWarnBeforeLeaving(rows.length > 0 && !isPending && !done);
  const name = classes.find((c) => c.id === classId)?.name;

  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <PageTitle icon={GraduationCap} tone="navy">Add many students</PageTitle>
      <p className="mb-6 mt-2 max-w-2xl text-sm leading-6 text-[#586478]">Choose a file with the class list. Check the table, then save. Nothing is saved before that.</p>
      <fieldset disabled={isPending} className="min-w-0 rounded-[16px] border border-[#e2e6ee] p-5 md:p-6">
        <div className="mb-5 max-w-[320px]">
          <Field id="import-class" label="Class and section">
            <Select id="import-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <StudentFile rows={rows} onChange={setRows} taken={taken} language={language} onLanguage={setLanguage} onBusy={setReading} />
      </fieldset>
      <ErrorText>{error}</ErrorText>
      {wrong > 0 ? <p className="mt-4 text-sm text-[#b02a2d]">Correct or remove the red rows first.</p> : null}
      <div className="mt-6 flex gap-3">
        <Button
          type="button"
          disabled={isPending || reading || rows.length === 0 || wrong > 0}
          onClick={() => save(() => addStudents(classId, rows, language), `${rows.length} ${rows.length === 1 ? "student was" : "students were"} added to ${name}`, () => { setDone(true); router.push(`/school/classes/${classId}`); })}
          className="h-[46px] rounded-[10px] px-6"
        >
          {isPending ? "Adding..." : rows.length > 0 ? `Add ${rows.length} to ${name}` : "Add students"}
        </Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => { if (rows.length === 0 || window.confirm("Leave without saving?")) router.push("/school/students"); }} className="h-[46px] rounded-[10px] px-5">Cancel</Button>
      </div>
    </main>
  );
}
