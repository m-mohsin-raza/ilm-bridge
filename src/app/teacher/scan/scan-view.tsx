"use client";
/* eslint-disable @next/next/no-img-element -- the photo is a local preview that next/image cannot load */

import { ScanLine } from "lucide-react";
import { PageTitle } from "@/components/icon-tile";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { Spinner } from "@/components/spinner";
import { readPhoto, saveRecords } from "@/lib/actions";
import { closedOn } from "@/lib/calendar";
import { readSheet } from "@/lib/read-sheet";
import { emptySheet, guessColumn, readColumn, type SheetTable } from "@/lib/sheet";
import { shrinkPhoto } from "@/lib/shrink-photo";
import type { Attendance, ScanDetails, ScanForm, ScanRow } from "@/lib/types";

type ScanKind = "attendance" | "marks";
type ScanScreen = "form" | "reading" | "failed" | "check";

type ScanState = {
  screen: ScanScreen;
  kind: ScanKind;
  subject: string;
  topic: string;
  total: string;
  marksDate: string;
  attendanceDate: string;
  photo: File | null;
  previewUrl: string | null;
  rows: ScanRow[];
  busy: boolean;
  photoViewer: boolean;
  byHand: boolean;
  sheet: { table: SheetTable; column: number | null; notInClass: string[] } | null; // from an Excel file
  saveError: boolean;
};

const MAX_TOTAL = 1000;
const closedText = (why: string) => (why === "Sunday" ? "This day is a Sunday. Is the date right?" : `This day is a holiday in the academic calendar (${why}). Is the date right?`);

function CameraIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path d="M3 6.5h3l1.2-2h5.6l1.2 2h3v9H3v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="10" cy="11" r="2.8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function BackArrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatDate(value: string, longMonth = false) {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: longMonth ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function ScanView({ scanForm, className }: { scanForm: ScanForm; className: string }) {
  const router = useRouter();
  const [scan, setScan] = useState<ScanState>({
    screen: "form",
    kind: scanForm.subjects.length > 0 ? "marks" : "attendance",
    subject: scanForm.subjects[0] ?? "",
    topic: "",
    total: "10",
    marksDate: scanForm.today,
    attendanceDate: scanForm.today,
    photo: null,
    previewUrl: null,
    rows: [],
    busy: false,
    photoViewer: false,
    byHand: false,
    sheet: null,
    saveError: false,
  });
  const [edited, setEdited] = useState<string[]>([]); // students the teacher has filled in or corrected
  const currentRead = useRef(0); // goes up on Cancel, so a late answer is ignored
  const cameraInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (scan.previewUrl) URL.revokeObjectURL(scan.previewUrl);
    };
  }, [scan.previewUrl]);

  const details: ScanDetails = scan.kind === "attendance"
    ? { kind: "attendance", date: scan.attendanceDate }
    : { kind: "marks", subject: scan.subject, topic: scan.topic, total: Number(scan.total), date: scan.marksDate };

  const goodDate = (date: string) => date !== "" && date <= scanForm.today; // a date can also be typed
  const validForm = scan.kind === "attendance"
    ? goodDate(scan.attendanceDate)
    : Boolean(scan.subject && scan.topic.trim()) && Number(scan.total) > 0 && Number(scan.total) <= MAX_TOTAL && goodDate(scan.marksDate);
  const canRead = validForm && Boolean(scan.photo) && !scan.busy;

  function setKind(kind: ScanKind) {
    setScan((current) => ({ ...current, kind }));
  }

  function clearPhoto() {
    setScan((current) => ({ ...current, screen: "form", photo: null, previewUrl: null, busy: false, saveError: false }));
    if (cameraInput.current) cameraInput.current.value = "";
    if (photoInput.current) photoInput.current.value = "";
  }

  async function readSelectedPhoto(photo: File, previewUrl: string) {
    const read = ++currentRead.current;
    setEdited([]);
    const update = (change: Partial<ScanState>) => {
      if (read === currentRead.current) setScan((current) => ({ ...current, busy: false, ...change }));
    };
    setScan((current) => ({ ...current, screen: "reading", photo, previewUrl, busy: true, byHand: false, sheet: null, saveError: false }));
    try {
      const result = await readPhoto(details, photo);
      if (result.ok) update({ screen: "check", rows: result.rows });
      else update({ screen: "failed", saveError: result.reason === "failed" });
    } catch {
      update({ screen: "failed", saveError: true });
    }
  }

  function cancelRead() {
    currentRead.current += 1;
    setScan((current) => ({ ...current, screen: "form", busy: false }));
  }

  async function handleFile(file: File | undefined, autoRead = false) {
    if (!file || scan.busy) return;
    setScan((current) => ({ ...current, busy: true }));
    try {
      // Phone photos are often bigger than the upload limit, so shrink first. It throws if this is not a photo.
      const photo = await shrinkPhoto(file);
      const previewUrl = URL.createObjectURL(photo);
      if (autoRead && validForm) await readSelectedPhoto(photo, previewUrl);
      else setScan((current) => ({ ...current, screen: "form", photo, previewUrl, busy: false }));
    } catch {
      setScan((current) => ({ ...current, screen: "failed", busy: false, saveError: false }));
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>, autoRead: boolean) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    void handleFile(file, autoRead);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void handleFile(event.dataTransfer.files[0]);
  }

  function startRead() {
    if (!canRead || !scan.photo || !scan.previewUrl) return;
    void readSelectedPhoto(scan.photo, scan.previewUrl);
  }

  /** Students with approved leave on this day are already filled in. */
  function rowsToType(): ScanRow[] {
    if (scan.kind === "marks") return scanForm.emptyRows;
    const away = new Set(scanForm.onLeave.filter((l) => l.from <= scan.attendanceDate && l.to >= scan.attendanceDate).map((l) => l.studentId));
    return scanForm.emptyRows.map((row) => (away.has(row.studentId) ? { ...row, value: "leave" } : row));
  }

  function typeByHand() {
    if (!validForm) return;
    setEdited([]);
    setScan((current) => ({
      ...current,
      screen: "check",
      byHand: true,
      sheet: null,
      rows: rowsToType(),
      busy: false,
      saveError: false,
    }));
  }

  function retakePhoto() {
    clearPhoto();
    setScan((current) => ({ ...current, rows: [], sheet: null, photoViewer: false }));
  }

  function showColumn(table: SheetTable, column: number | null) {
    const { rows, notInClass } = readColumn(table, column, details, scanForm.emptyRows);
    setEdited([]);
    setScan((current) => ({
      ...current, screen: "check", byHand: false, sheet: { table, column, notInClass }, rows, photo: null, previewUrl: null, busy: false, saveError: false,
    }));
  }

  async function onSheetChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || scan.busy || !validForm) return;
    setSheetError(null);
    setScan((current) => ({ ...current, busy: true }));
    const sheet = await readSheet(file);
    if (sheet.ok) return showColumn(sheet.table, guessColumn(sheet.table, details));
    setSheetError(sheet.error);
    setScan((current) => ({ ...current, busy: false }));
  }

  function changeColumn(value: string) {
    if (!scan.sheet) return;
    if (edited.length > 0 && !window.confirm("Read another column? Your changes in this table will be cleared.")) return;
    showColumn(scan.sheet.table, value === "" ? null : Number(value));
  }

  function downloadEmptySheet() {
    const url = URL.createObjectURL(new Blob([emptySheet(scan.kind, scanForm.emptyRows)], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${className} ${scan.kind}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function leaveTable() {
    if (filledRows === 0 || window.confirm("Go back? This table will be cleared.")) retakePhoto();
  }

  function updateMark(studentId: string, raw: string) {
    setEdited((current) => [...current, studentId]);
    setScan((current) => ({
      ...current,
      rows: current.rows.map((row) => row.studentId === studentId
        ? { ...row, value: raw === "" ? null : Number(raw) }
        : row),
    }));
  }

  function updateAttendance(studentId: string, value: Attendance) {
    setEdited((current) => [...current, studentId]);
    setScan((current) => ({
      ...current,
      rows: current.rows.map((row) => row.studentId === studentId ? { ...row, value } : row),
    }));
  }

  /** Only when typing by hand: after a photo, an empty row must be checked with the paper. */
  function markRestPresent() {
    setEdited((current) => [...current, ...scan.rows.filter((row) => row.value === null).map((row) => row.studentId)]);
    setScan((current) => ({ ...current, rows: current.rows.map((row) => (row.value === null ? { ...row, value: "present" } : row)) }));
  }
  const closed = scan.kind === "attendance" && scan.attendanceDate ? closedOn(scanForm.holidays, scan.attendanceDate) : null;

  const isInvalid = (row: ScanRow) => typeof row.value === "number" && !(row.value >= 0 && row.value <= Number(scan.total));
  const filledRows = scan.rows.filter((row) => row.value !== null).length;
  const needsCheck = (row: ScanRow) => row.unclear && (row.value === null || !edited.includes(row.studentId));
  const unclearCount = scan.rows.filter(needsCheck).length;
  const clearCount = scan.rows.filter((row) => !row.unclear).length;
  const invalidMarks = scan.kind === "marks" && scan.rows.some(isInvalid);
  const canSave = !scan.busy && !invalidMarks && scan.rows.length > 0 && (
    scan.kind === "marks" ? scan.rows.some((row) => row.value !== null) : scan.rows.every((row) => row.value === "present" || row.value === "absent" || row.value === "leave")
  );

  const saveHint = invalidMarks
    ? `Marks must be from 0 to ${scan.total}.`
    : scan.kind === "attendance" && filledRows < scan.rows.length
      ? `${scan.rows.length - filledRows} ${scan.rows.length - filledRows === 1 ? "student" : "students"} left. Choose P, A or L.`
      : null;
  useWarnBeforeLeaving(scan.screen === "check" && filledRows > 0);

  async function saveCheck() {
    if (!canSave) return;
    // A guess from a blurry photo must never be saved by accident.
    if (unclearCount > 0 && !window.confirm(`${unclearCount} ${unclearCount === 1 ? "student still says" : "students still say"} "Please check". Save only if you have checked them with the ${scan.sheet ? "sheet" : "paper"}. Save now?`)) return;
    setScan((current) => ({ ...current, busy: true, saveError: false }));
    try {
      const saved = await saveRecords(details, scan.rows);
      const absentCount = scan.rows.filter((row) => row.value === "absent").length;
      toast.success(scan.kind === "marks" ? `Marks saved for ${saved} ${saved === 1 ? "student" : "students"}` : `Attendance saved. ${absentCount} absent.`);
      router.push("/teacher");
    } catch {
      setScan((current) => ({ ...current, busy: false, saveError: true }));
    }
  }

  function photoBox(className: string) {
    return (
      <div className={`flex items-center justify-center overflow-hidden rounded-[14px] bg-[#f1f3f6] ${className}`}>
        {scan.previewUrl
          ? <img src={scan.previewUrl} alt="" className="h-full w-full object-contain" />
          : <span className="text-sm text-[#586478]">No photo</span>}
      </div>
    );
  }

  function attendanceButtons(row: ScanRow, compact = false) {
    const options: { label: string; value: Attendance; selected: string }[] = [
      { label: "P", value: "present", selected: "border-[#1957d2] bg-[#1957d2] text-white" },
      { label: "A", value: "absent", selected: "border-[#9f1d28] bg-[#9f1d28] text-white" },
      { label: "L", value: "leave", selected: "border-[#c97808] bg-[#c97808] text-white" },
    ];
    return (
      <div className="flex items-center gap-1.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={`${row.name}: ${option.label}`}
            aria-pressed={row.value === option.value}
            onClick={() => updateAttendance(row.studentId, option.value)}
            className={`size-9 rounded-[7px] border text-sm font-semibold ${row.value === option.value ? option.selected : "border-[#cdd3df] bg-white text-[#586478]"}`}
          >{option.label}</button>
        ))}
        {needsCheck(row) ? <span className={`ml-1 whitespace-nowrap rounded-full bg-[#fff1d6] px-2 py-1 text-xs font-medium text-[#9a5700] ${compact ? "hidden" : ""}`}>Please check</span> : null}
      </div>
    );
  }

  function formFields() {
    const dateInput = (attendance: boolean) => (
      <div className="min-w-0 space-y-2">
        <Label htmlFor={attendance ? "attendance-date" : "quiz-date"} className="text-sm text-[#131f35]">
          {attendance ? "Attendance date" : "Quiz date"}
        </Label>
        <Input
          id={attendance ? "attendance-date" : "quiz-date"}
          type="date"
          lang="en-GB"
          value={attendance ? scan.attendanceDate : scan.marksDate}
          max={scanForm.today}
          onChange={(event) => setScan((current) => attendance
            ? { ...current, attendanceDate: event.target.value }
            : { ...current, marksDate: event.target.value })}
          className="h-[50px] rounded-[10px] bg-white px-3"
        />
        {attendance && closed ? <p role="status" className="text-sm text-[#8d5406]">{closedText(closed)}</p> : null}
      </div>
    );

    return (
      <>
        {/* Marks belong to the subject teacher, attendance to the class teacher. */}
        <fieldset hidden={!scanForm.canTakeAttendance || scanForm.subjects.length === 0}>
          <legend className="mb-2 text-sm font-medium text-[#131f35]">What do you want to add?</legend>
          <div className="flex w-full rounded-[10px] bg-[#f1f3f6] p-1">
            {(["attendance", "marks"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={scan.kind === kind}
                onClick={() => setKind(kind)}
                className={`h-10 flex-1 rounded-[8px] text-sm font-medium capitalize transition-colors ${scan.kind === kind ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478] hover:text-[#131f35]"}`}
              >
                {kind === "attendance" ? "Attendance" : "Marks"}
              </button>
            ))}
          </div>
        </fieldset>

        {scan.kind === "attendance" ? (
          <div className="space-y-2">
            {dateInput(true)}
            <p className="text-sm text-[#586478]">One photo or column should show one day of attendance.</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="subject" className="text-sm text-[#131f35]">Subject</Label>
              <select
                id="subject"
                value={scan.subject}
                onChange={(event) => setScan((current) => ({ ...current, subject: event.target.value, topic: "" }))}
                className="h-[50px] w-full rounded-[10px] border border-input bg-white px-3 text-base text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20"
              >
                {scanForm.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic" className="text-sm text-[#131f35]">Topic</Label>
              <Input
                id="topic"
                list="scan-topic-options"
                placeholder="Type or choose a topic"
                maxLength={80}
                value={scan.topic}
                onChange={(event) => setScan((current) => ({ ...current, topic: event.target.value }))}
                className="h-[50px] rounded-[10px] bg-white px-3"
              />
              <datalist id="scan-topic-options">{scanForm.topics.filter((item) => item.subject === scan.subject).map((item) => <option key={item.topic} value={item.topic} />)}</datalist>
              <p className="text-sm text-[#586478]">The topic lets the app find weak topics.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="total" className="text-sm text-[#131f35]">Total marks</Label>
                <Input
                  id="total"
                  type="number"
                  min="1"
                  max={MAX_TOTAL}
                  step="1"
                  value={scan.total}
                  onChange={(event) => setScan((current) => ({ ...current, total: event.target.value }))}
                  className="h-[50px] rounded-[10px] bg-white px-3"
                />
              </div>
              {dateInput(false)}
            </div>
          </>
        )}
      </>
    );
  }

  function fileInputs() {
    return (
      <>
        <input
          ref={cameraInput}
          id="scan-camera-input"
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Take photo"
          tabIndex={-1}
          disabled={scan.busy}
          className="sr-only"
          onChange={(event) => onFileChange(event, true)}
        />
        <input
          ref={photoInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose a photo"
          tabIndex={-1}
          disabled={scan.busy}
          className="sr-only"
          onChange={(event) => onFileChange(event, window.matchMedia("(max-width: 767px)").matches)}
        />
        <input
          ref={sheetInput}
          type="file"
          accept=".xlsx,.xls,.csv"
          aria-label="Choose an Excel file"
          tabIndex={-1}
          disabled={scan.busy}
          className="sr-only"
          onChange={(event) => void onSheetChange(event)}
        />
      </>
    );
  }

  function choosePhoto() {
    photoInput.current?.click();
  }

  function excelBox() {
    return (
      <div className="rounded-[14px] border border-[#e2e6ee] p-4">
        <p className="text-sm font-medium text-[#131f35]">Is it already in Excel?</p>
        <p className="mt-1 text-sm text-[#586478]">The first row needs headings like Roll No, Name and {scan.kind === "marks" ? "Marks" : "Attendance"}.</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button type="button" variant="outline" disabled={!validForm || scan.busy} onClick={() => sheetInput.current?.click()} className="h-[42px] rounded-[10px] px-5">Upload Excel file</Button>
          <button type="button" onClick={downloadEmptySheet} className="text-sm font-medium text-[#1957d2] hover:underline">Get an empty sheet</button>
        </div>
        {sheetError ? <p role="alert" className="mt-3 text-sm text-[#b02a2d]">{sheetError}</p> : null}
      </div>
    );
  }

  function columnChoice({ table, column, notInClass }: NonNullable<ScanState["sheet"]>) {
    return (
      <div className="mt-4 max-w-[760px] space-y-3">
        {table.columns.length > 1 || column === null ? (
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="sheet-column" className="text-sm text-[#131f35]">Column in your sheet</Label>
            <select
              id="sheet-column"
              value={column ?? ""}
              onChange={(event) => changeColumn(event.target.value)}
              className="h-[42px] min-w-[200px] max-w-full rounded-[10px] border border-input bg-white px-3 text-base text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20"
            >
              <option value="">Choose a column</option>
              {table.columns.map((c) => <option key={c.index} value={c.index}>{c.label}</option>)}
            </select>
          </div>
        ) : null}
        {notInClass.length > 0 ? (
          <p className="rounded-[10px] bg-[#ffeed3] p-3 text-sm text-[#131f35]">
            Not in {className}, so left out: {notInClass.slice(0, 5).join(", ")}{notInClass.length > 5 ? ` and ${notInClass.length - 5} more` : ""}.
          </p>
        ) : null}
      </div>
    );
  }

  function readingSummary() {
    return scan.kind === "attendance"
      ? `Attendance, ${formatDate(scan.attendanceDate)}`
      : `${scan.subject}, ${scan.topic}, ${formatDate(scan.marksDate)}, out of ${scan.total}`;
  }

  function readingContent(phone = false) {
    return (
      <div className="flex flex-col items-center text-center">
        <Spinner />
        <h2 className="mt-4 text-lg font-semibold text-[#131f35]">Reading your photo</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-[#586478]">
          {phone
            ? "This can take up to a minute. Nothing is saved yet."
            : scan.kind === "attendance"
              ? "This can take up to a minute. Next, you check every row. Nothing is saved yet."
              : "This can take up to a minute. Next, you check every mark. Nothing is saved yet."}
        </p>
      </div>
    );
  }

  function header(phone = false, includeClassLine = true) {
    return (
      <>
        <header className="hidden items-end justify-between gap-4 pb-7 md:flex">
          <div>
            <PageTitle icon={ScanLine} tone="green">Scan a register</PageTitle>
            {includeClassLine ? <p className="mt-2 text-sm text-[#586478]">{className}, {scanForm.emptyRows.length} students</p> : null}
          </div>
        </header>
        {phone ? (
          <header className="flex items-center gap-3 pb-5 md:hidden">
            <Link href="/teacher" aria-label={`Back to ${className}`} className="text-[#1957d2]"><BackArrow /></Link>
            <PageTitle icon={ScanLine} tone="green">Scan a register</PageTitle>
          </header>
        ) : null}
      </>
    );
  }

  if (scan.screen === "check") {
    const isAttendance = scan.kind === "attendance";
    // Sorted by what the AI was unsure about, so a row does not move while the teacher types in it.
    const sortedPhoneRows = [...scan.rows].sort((a, b) => Number(b.unclear) - Number(a.unclear) || a.rollNo - b.rollNo);
    const what = isAttendance ? `Attendance, ${formatDate(scan.attendanceDate)}` : `${scan.subject}, ${scan.topic}`;
    const noPhoto = scan.byHand || scan.sheet !== null;
    const title = scan.sheet ? "Check the Excel sheet" : scan.byHand ? (isAttendance ? "Type attendance" : "Type marks") : null;
    const titleLine = scan.sheet?.column === null
      ? `${what}. Choose which column to read.`
      : scan.byHand
      ? `${what}. ${isAttendance ? "Choose present, absent or leave for every student." : "Leave a box empty if there is no mark."}`
      : `${what}. ${clearCount} ${isAttendance ? "rows" : "marks"} read clearly${unclearCount > 0 ? `, ${unclearCount} ${unclearCount === 1 ? "needs" : "need"} your check` : clearCount < scan.rows.length ? ", you checked the rest" : ""}.`;
    const phoneLine = isAttendance
        ? formatDate(scan.attendanceDate)
      : `${scan.subject}, ${scan.topic}, out of ${scan.total}`;
    const saveLabel = isAttendance ? "Save attendance" : "Save marks";

    return (
      <main className="mx-auto min-h-[calc(100svh-68px)] max-w-[1280px] bg-white px-[22px] pb-28 pt-5 md:pb-8 md:pt-8">
        {scan.saveError ? <div role="alert" className="mb-5 rounded-[10px] bg-[#feebe9] p-4 text-[15px] text-[#b02a2d]">Something went wrong. Your table is still here. Check your internet and try again.</div> : null}
        <div className="hidden items-start justify-between gap-6 md:flex">
          <div>
            <h1 className="text-[32px] font-bold leading-tight text-[#131f35]">{title ?? "Check what AI read"}</h1>
            <p className="mt-2 text-sm text-[#586478]">{titleLine}</p>
            {saveHint ? <p role="status" className="mt-1 text-sm font-medium text-[#8d5406]">{saveHint}</p> : null}
          </div>
          <div className="flex shrink-0 gap-3">
            <Button type="button" variant="outline" onClick={noPhoto ? leaveTable : retakePhoto} className="h-[46px] rounded-[10px] px-5">{noPhoto ? "Back" : "Retake photo"}</Button>
            <Button type="button" onClick={saveCheck} disabled={!canSave} className="h-[46px] rounded-[10px] px-5 disabled:bg-[#e2e6ee] disabled:text-[#586478] disabled:opacity-100">{scan.busy ? "Saving..." : saveLabel}</Button>
          </div>
        </div>

        <header className="mb-3 flex items-center gap-3 md:hidden">
          <button type="button" aria-label="Back to scan form" onClick={leaveTable} className="text-[#1957d2]"><BackArrow /></button>
          <h1 className="min-w-0 flex-1 text-xl font-bold text-[#131f35]">{title ?? (isAttendance ? "Check attendance" : "Check marks")}</h1>
          {unclearCount > 0 ? <span className="whitespace-nowrap rounded-full bg-[#fff1d6] px-2.5 py-1 text-xs font-semibold text-[#9a5700]">{unclearCount} to check</span> : null}
        </header>
        <p className="mb-5 text-sm text-[#586478] md:hidden">{phoneLine}</p>
        {scan.sheet ? columnChoice(scan.sheet) : null}

        <div className={`grid gap-7 md:mt-8 md:gap-8 ${scan.previewUrl ? "md:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]" : "max-w-[760px]"}`}>
          <section className={scan.previewUrl ? "hidden md:block" : "hidden"}>
            <h2 className="mb-3 text-base font-semibold text-[#131f35]">Your photo</h2>
            {photoBox("h-[min(70vh,620px)] min-h-[360px]")}
          </section>

          <section className="min-w-0">
            {closed ? <p role="status" className="mb-4 rounded-[10px] bg-[#ffeed3] p-3 text-[15px] text-[#8d5406]">{closedText(closed)}</p> : null}
            <h2 className="mb-3 hidden text-base font-semibold text-[#131f35] md:block">{isAttendance ? "Attendance table" : "Marks table"}</h2>
            {isAttendance && scan.byHand && filledRows < scan.rows.length ? (
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button type="button" variant="outline" disabled={scan.busy} onClick={markRestPresent} className="h-[44px] rounded-[10px] px-5">{filledRows === 0 ? "All present" : "The rest are present"}</Button>
                <span className="text-sm text-[#586478]">Then change only the students who are absent or on leave.</span>
              </div>
            ) : null}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#e2e6ee] text-xs font-medium text-[#586478]">
                    <th className="w-[68px] px-3 py-3">Roll</th>
                    <th className="px-3 py-3">Student</th>
                    <th className="px-3 py-3">{isAttendance ? "Present, absent or leave" : `Marks out of ${scan.total}`}</th>
                  </tr>
                </thead>
                <tbody>
                  {scan.rows.map((row) => {
                    const invalid = isInvalid(row);
                    return (
                      <tr key={row.studentId} className="border-b border-[#edf0f5]">
                        <td className="px-3 py-3 text-sm text-[#7b8493]">{row.rollNo}</td>
                        <td className="px-3 py-3 text-sm font-medium text-[#131f35]">{row.name}</td>
                        <td className="px-3 py-2">
                          {isAttendance ? attendanceButtons(row) : (
                            <div className="flex items-center gap-2">
                              <Input
                                aria-label={`${row.name} marks`}
                                type="number"
                                min="0"
                                max={scan.total}
                                step="1"
                                value={row.value === null ? "" : String(row.value)}
                                onChange={(event) => updateMark(row.studentId, event.target.value)}
                                className={`h-9 w-[76px] rounded-[8px] bg-white px-2 text-center ${invalid ? "border-[#c62d3b] ring-1 ring-[#c62d3b]" : needsCheck(row) ? "border-[#d58a17] ring-1 ring-[#d58a17]" : "border-[#cdd3df]"}`}
                              />
                              {needsCheck(row) ? <span className="whitespace-nowrap rounded-full bg-[#fff1d6] px-2 py-1 text-xs font-medium text-[#9a5700]">Please check</span> : null}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-0 md:hidden">
              {sortedPhoneRows.map((row) => {
                const invalid = isInvalid(row);
                return (
                  <div key={row.studentId} className="flex min-h-[68px] items-center justify-between gap-3 border-b border-[#e2e6ee] py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#131f35]">{row.name}</p>
                      {needsCheck(row)
                        ? <p className="mt-1 text-xs font-medium text-[#9a5700]">Please check</p>
                        : <p className="mt-1 text-xs text-[#7b8493]">Roll {row.rollNo}</p>}
                    </div>
                    {isAttendance ? attendanceButtons(row, true) : (
                      <Input
                        aria-label={`${row.name} marks`}
                        type="number"
                        min="0"
                        max={scan.total}
                        step="1"
                        value={row.value === null ? "" : String(row.value)}
                        onChange={(event) => updateMark(row.studentId, event.target.value)}
                        className={`h-10 w-[70px] shrink-0 rounded-[8px] bg-white px-2 text-center ${invalid ? "border-[#c62d3b] ring-1 ring-[#c62d3b]" : needsCheck(row) ? "border-[#d58a17] ring-1 ring-[#d58a17]" : "border-[#cdd3df]"}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap gap-3 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
          {saveHint ? <p role="status" className="w-full text-sm font-medium text-[#8d5406]">{saveHint}</p> : null}
          {scan.previewUrl ? <Button type="button" variant="outline" onClick={() => setScan((current) => ({ ...current, photoViewer: true }))} className="h-[50px] flex-1 rounded-[10px]">See photo</Button> : null}
          <Button type="button" onClick={saveCheck} disabled={!canSave} className="h-[50px] flex-1 rounded-[10px] disabled:bg-[#e2e6ee] disabled:text-[#586478] disabled:opacity-100">{scan.busy ? "Saving..." : saveLabel}</Button>
        </div>

        {scan.photoViewer ? (
          <div className="fixed inset-0 z-50 flex flex-col bg-white p-4" role="dialog" aria-modal="true" aria-label="Your photo">
            <div className="mb-3 flex justify-end">
              <Button type="button" variant="outline" aria-label="Close photo" onClick={() => setScan((current) => ({ ...current, photoViewer: false }))} className="h-10 w-10 rounded-[10px] p-0">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </Button>
            </div>
            {photoBox("min-h-0 flex-1")}
          </div>
        ) : null}
      </main>
    );
  }

  if (scan.screen === "failed") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-[1280px] items-center justify-center px-[22px] py-12">
        <section className="w-full max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-7 text-center">
          <h1 className="text-xl font-semibold text-[#131f35]">{scan.saveError ? "Something went wrong" : "We could not read this photo"}</h1>
          <p className="mt-2 text-base text-[#586478]">
            {scan.saveError ? "Your photo is still here. Check your internet and try again." : "Take it again in good light, with the whole page showing."}
          </p>
          <div className="mt-6 flex flex-col gap-3 md:flex-row md:justify-center">
            {scan.saveError
              ? <Button type="button" onClick={() => { if (scan.photo && scan.previewUrl) void readSelectedPhoto(scan.photo, scan.previewUrl); }} className="h-[46px] rounded-[10px] px-5">Try again</Button>
              : <Button type="button" onClick={retakePhoto} className="h-[46px] rounded-[10px] px-5">Retake photo</Button>}
            <Button type="button" variant="outline" onClick={validForm ? typeByHand : retakePhoto} className="h-[46px] rounded-[10px] px-5">{validForm ? "Type by hand" : "Back"}</Button>
          </div>
        </section>
      </main>
    );
  }

  if (scan.screen === "reading") {
    return (
      <main className="mx-auto max-w-[1280px] px-[22px] py-6">
        {header(true, false)}
        <p className="hidden pb-5 text-sm text-[#586478] md:block">{readingSummary()}</p>
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div className="hidden h-[440px] items-center justify-center overflow-hidden rounded-[16px] bg-[#f1f3f6] md:flex">
            {scan.previewUrl ? <img src={scan.previewUrl} alt="" className="h-full w-full object-contain" /> : null}
          </div>
          <div className="flex min-h-[calc(100svh-190px)] flex-col items-center md:justify-center md:min-h-0">
            <div className="mb-6 h-[250px] w-full overflow-hidden rounded-[16px] bg-[#f1f3f6] md:hidden">
              {scan.previewUrl ? <img src={scan.previewUrl} alt="" className="h-full w-full object-cover" /> : null}
            </div>
            <div className="my-auto hidden md:block">{readingContent()}</div>
            <div className="my-auto md:hidden">{readingContent(true)}</div>
            <Button type="button" variant="outline" onClick={cancelRead} className="mt-6 hidden h-[46px] rounded-[10px] px-6 md:inline-flex">Cancel</Button>
          </div>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
          <Button type="button" variant="outline" onClick={cancelRead} className="h-[52px] w-full rounded-[10px]">Cancel</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-32 md:pb-8">
      {fileInputs()}
      <div className="mx-auto max-w-[1280px] px-[22px] pt-6 md:pt-8">
        {header(true)}
        <div className="grid gap-8 md:grid-cols-2 md:gap-10">
          <section className="space-y-5">
            {formFields()}
            {excelBox()}
          </section>

          <section className="hidden space-y-3 md:block">
            <Label className="text-sm text-[#131f35]">Photo of the {scan.kind === "attendance" ? "attendance register" : "marks sheet"}</Label>
            {scan.photo && scan.previewUrl ? (
              <>
                <div className="flex h-[300px] items-center justify-center overflow-hidden rounded-[14px] bg-[#f1f3f6]">
                  <img src={scan.previewUrl} alt="" className="h-full w-full object-contain" />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#586478]">1 photo added</span>
                  <button type="button" onClick={choosePhoto} disabled={scan.busy} className="font-medium text-[#1957d2] hover:underline disabled:opacity-50">Change photo</button>
                </div>
              </>
            ) : (
              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
                className="flex min-h-[300px] flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-[#c4d8fd] bg-white px-5 text-center"
              >
                <span className="text-[#1957d2]"><CameraIcon /></span>
                <p className="mt-4 font-semibold text-[#131f35]">Drop a photo here</p>
                <p className="mt-1 text-sm text-[#586478]">JPG or PNG</p>
                <Button type="button" variant="outline" onClick={choosePhoto} disabled={scan.busy} className="mt-5 h-[42px] rounded-[10px] px-5">Choose photo</Button>
              </div>
            )}
            <div className="flex items-center gap-3 pt-1">
              <Button
                type="button"
                disabled={!canRead}
                onClick={startRead}
                className="h-[46px] rounded-[10px] px-5 disabled:bg-[#e2e6ee] disabled:text-[#586478] disabled:opacity-100"
              >
                Read photo
              </Button>
              <Button type="button" variant="ghost" onClick={typeByHand} disabled={!validForm || scan.busy} className="h-[46px] px-3 text-[#131f35]">
                {scan.kind === "attendance" ? "Type attendance by hand" : "Type marks by hand"}
              </Button>
            </div>
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:hidden">
        <Button type="button" disabled={!validForm || scan.busy} onClick={() => cameraInput.current?.click()} className="h-[52px] w-full rounded-[10px] text-base font-semibold">
          <CameraIcon />
          Take photo
        </Button>
        <p className="mt-2 text-center text-sm text-[#586478]">
          {validForm ? (
            <>
              <button type="button" disabled={scan.busy} onClick={choosePhoto} className="underline underline-offset-2">Choose a photo</button>
              <span> or </span>
              <button type="button" disabled={scan.busy} onClick={typeByHand} className="underline underline-offset-2">type by hand</button>
            </>
          ) : "Fill in every box first."}
        </p>
      </div>
    </main>
  );
}
