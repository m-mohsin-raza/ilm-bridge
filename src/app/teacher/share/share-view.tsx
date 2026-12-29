"use client";

import { PageTitle } from "@/components/icon-tile";
import { Share2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BOX, ErrorText, Field, Select, TEXT_BUTTON } from "@/app/school/form-parts";
import { useSave } from "@/app/school/use-save";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { shortDate } from "@/lib/messages";
import { MAX_FILE, NOTICE_LABEL, type Notice, type NoticeForm, type SharePage } from "@/lib/share";
import { addNote, addNotice, deleteNote, deleteNotice, resetNotesLink } from "@/lib/share-actions";

const CARD = "self-start rounded-[16px] border border-[#e2e6ee] p-5 md:p-6";
const DELETE = "shrink-0 text-sm font-medium text-[#b02a2d] hover:underline disabled:opacity-50";

function Notices({ className, notices }: { className: string; notices: Notice[] }) {
  const empty: NoticeForm = { kind: "homework", body: "", dueDate: "" };
  const [form, setForm] = useState(empty);
  const { error, isPending, save } = useSave();

  function submit(event: FormEvent) {
    event.preventDefault();
    save(() => addNotice(form), "Parents can see the notice now", ({ alerted }) => {
      setForm(empty);
      if (alerted > 0) toast(`${alerted} ${alerted === 1 ? "parent" : "parents"} got a phone alert`);
    });
  }

  // Without a number, WhatsApp asks where to send it, so the teacher can choose the class group.
  function share(notice: Notice) {
    const text = [`${className}: ${NOTICE_LABEL[notice.kind]}`, notice.body, notice.dueDate ? `Date: ${shortDate(notice.dueDate)}` : ""].filter(Boolean).join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return (
    <section className={CARD}>
      <h2 className="text-[19px] font-semibold text-[#131f35]">Notice for the whole class</h2>
      <p className="mt-1 text-sm text-[#586478]">Write it once. Every parent of {className} sees it on their page.</p>
      <form onSubmit={submit} noValidate className="mt-5">
        <fieldset disabled={isPending} className="grid gap-4 sm:grid-cols-2">
          <Field id="notice-kind" label="Type">
            <Select id="notice-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as NoticeForm["kind"] })}>
              {Object.entries(NOTICE_LABEL).filter(([kind]) => kind !== "holiday").map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
            </Select>
          </Field>
          <Field id="notice-date" label="Date (you can leave it empty)">
            <Input id="notice-date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={BOX} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="notice-body" label="Notice">
              <Textarea id="notice-body" dir="auto" maxLength={500} placeholder="Maths: exercise 4.2, questions 1 to 5" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="min-h-[96px] rounded-[10px] bg-white px-3 py-2.5 text-base md:text-base" />
            </Field>
          </div>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Send to the class"}</Button>
      </form>
      {notices.length > 0 ? (
        <ul className="mt-6 divide-y divide-[#e2e6ee] border-t border-[#e2e6ee]">
          {notices.map((notice) => (
            <li key={notice.id} className="py-4">
              <p className="text-sm text-[#586478]">{notice.fromSchool ? "From the school: " : ""}{NOTICE_LABEL[notice.kind]}{notice.dueDate ? `, for ${shortDate(notice.dueDate)}` : `, ${shortDate(notice.date)}`}</p>
              <p dir="auto" className="mt-1 whitespace-pre-line text-[15px] text-[#131f35] [overflow-wrap:anywhere]">{notice.body}</p>
              <div className="mt-2 flex gap-5">
                <button type="button" onClick={() => share(notice)} className={TEXT_BUTTON}>Share in WhatsApp group</button>
                {notice.fromSchool ? null : <button type="button" disabled={isPending} onClick={() => save(() => deleteNotice(notice.id), "Notice deleted")} className={DELETE}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Notes({ subjects, topics, notes, notesPath, isClassTeacher }: SharePage) {
  const [subject, setSubject] = useState<string>(subjects[0] ?? "");
  const { error, setError, isPending, save } = useSave();
  const formRef = useRef<HTMLFormElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    // A bigger file would not even reach the server, so say it here.
    if (file instanceof File && file.size > MAX_FILE) return setError("The file is bigger than 4 MB.");
    save(() => addNote(form), "Notes added", () => formRef.current?.reset());
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${notesPath}`);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  }

  return (
    <section className={CARD}>
      <h2 className="text-[19px] font-semibold text-[#131f35]">Study notes</h2>
      <p className="mt-1 text-sm text-[#586478]">Parents see the notes for their child&apos;s weak topics first. Use your own notes, not pages of a book.</p>
      {subjects.length > 0 ? (
        <form ref={formRef} onSubmit={submit} noValidate className="mt-5">
          <fieldset disabled={isPending} className="grid gap-4 sm:grid-cols-2">
            <Field id="note-subject" label="Subject">
              <Select id="note-subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {subjects.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <Field id="note-topic" label="Topic">
              <Input id="note-topic" name="topic" list="note-topics" maxLength={80} autoComplete="off" placeholder="Type or choose a topic" className={BOX} />
              <datalist id="note-topics">{topics.filter((t) => t.subject === subject).map((t) => <option key={t.topic} value={t.topic} />)}</datalist>
            </Field>
            <div className="sm:col-span-2">
              <Field id="note-title" label="Title">
                <Input id="note-title" name="title" maxLength={100} autoComplete="off" placeholder="Fractions with roti pictures" className={BOX} />
              </Field>
            </div>
            <Field id="note-file" label="PDF or photo, up to 4 MB">
              <Input id="note-file" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className={`${BOX} py-2.5 text-sm`} />
            </Field>
            <Field id="note-url" label="Or a link">
              <Input id="note-url" name="url" type="url" inputMode="url" autoComplete="off" placeholder="https://" className={BOX} />
            </Field>
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={isPending} className="mt-4 h-[46px] rounded-[10px] px-6">{isPending ? "Saving..." : "Add notes"}</Button>
        </form>
      ) : null}
      {notes.length > 0 ? (
        <ul className="mt-6 divide-y divide-[#e2e6ee] border-t border-[#e2e6ee]">
          {notes.map((note) => (
            <li key={note.id} className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <a href={note.href} target="_blank" rel="noreferrer" className="block truncate text-[15px] font-medium text-[#1448b0] hover:underline">{note.title}</a>
                <p className="text-sm text-[#586478]">{note.topic}, {note.subject}</p>
              </div>
              {subjects.includes(note.subject) ? <button type="button" disabled={isPending} onClick={() => { if (window.confirm(`Delete "${note.title}"?`)) save(() => deleteNote(note.id), "Notes deleted"); }} className={DELETE}>Delete</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {notesPath ? (
        <div className="mt-6 rounded-[12px] bg-[#f7f9fd] p-4">
          <h3 className="font-semibold text-[#131f35]">Link for tuition teachers</h3>
          <p className="mt-1 text-sm text-[#586478]">It opens only these notes. No names, marks or attendance.</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            <button type="button" onClick={() => void copy()} className={TEXT_BUTTON}>Copy link</button>
            <a href={notesPath} target="_blank" rel="noreferrer" className={TEXT_BUTTON}>Open</a>
            {isClassTeacher ? <button type="button" disabled={isPending} onClick={() => { if (window.confirm("Make a new link? The old one stops working.")) save(resetNotesLink, "New link is ready"); }} className={TEXT_BUTTON}>Reset link</button> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function ShareView(page: SharePage) {
  return (
    <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
      <PageTitle icon={Share2} tone="red">Share with {page.className}</PageTitle>
      <div className={`mt-6 grid gap-6 ${page.isClassTeacher ? "lg:grid-cols-2" : "max-w-[760px]"}`}>
        {page.isClassTeacher ? <Notices className={page.className} notices={page.notices} /> : null}
        <Notes {...page} />
      </div>
    </main>
  );
}
