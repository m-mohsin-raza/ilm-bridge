"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquareText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageTitle } from "@/components/icon-tile";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/spinner";
import { useWarnBeforeLeaving } from "@/components/use-warn-before-leaving";
import { VoicePlayer } from "@/components/voice-player";
import { WriteMessagesPanel } from "@/components/write-messages-panel";
import { NewParentLink } from "@/components/new-parent-link";
import { approveMessage, changeLanguage, makeVoice, markOpened, markTalked, resetParentLink, saveMessageEdit, sendOnWhatsApp, skipMessage } from "@/lib/actions";
import { shortName } from "@/lib/calculate";
import { byStudent, FILTERS, inFilter, inSearch, type Filter } from "@/lib/message-list";
import { shortDate } from "@/lib/messages";
import { todayInPakistan } from "@/lib/register";
import type { Lang, Message } from "@/lib/types";
import { canSend, SendMany } from "./send-many";

type Kind = Message["kind"];
type Task = "approve" | "send" | "talked" | "language" | "save" | "skip" | "voice";

const isApproved = (message: Message) => message.status === "approved" || message.status === "sent";
const textStyle = (language: Lang) => (language === "ur" ? "text-right font-urdu leading-[2.2]" : "text-left leading-7");
const textDirection = (language: Lang) => ({ dir: language === "ur" ? "rtl" : "ltr", lang: language }) as const;

function SmallCheck() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PencilIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m13 4 3 3M4 16l3.3-.7L16 6.6 13.4 4 4.7 12.7 4 16Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PlaneIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m3 9 13-6-4.5 14-2.7-5.8L3 9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M8.8 11.2 16 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

function BackArrow() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5"><path d="m12.5 4.5-6 5.5 6 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

const WHATSAPP_TAG = { sending: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent" };

function ApprovedTag({ message }: { message: Message }) {
  if (!isApproved(message)) return null;
  if (message.reply === "talk") return <span className="shrink-0 rounded-md bg-[#ffeed3] px-2.5 py-1 text-xs font-medium text-[#8a5200]">Wants to talk</span>;
  if (message.reply) return <span className="shrink-0 rounded-md bg-[#e1f7e7] px-2.5 py-1 text-xs font-medium text-[#1b683e]">{message.reply === "talked" ? "You talked" : "Parent understood"}</span>;
  if (message.whatsapp?.status === "failed") return <span className="shrink-0 rounded-md bg-[#feebe9] px-2.5 py-1 text-xs font-medium text-[#b02a2d]">Not sent</span>;
  const byApp = message.whatsapp && WHATSAPP_TAG[message.whatsapp.status];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#e1f7e7] px-2.5 py-1 text-xs font-medium text-[#1b683e]">
      {byApp ? byApp : message.status === "sent" ? "Opened in WhatsApp" : message.alerted ? "Alert sent" : "Approved"}
    </span>
  );
}

function Facts({ message }: { message: Message }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-[#131f35]">Based on</h2>
      <p className="mt-1 hidden text-sm text-[#586478] md:block">Facts from your register</p>
      <div className="mt-2 md:mt-4">
        {message.facts.map((group) => (
          <div key={group.title} className="border-t border-[#e2e6ee] py-3">
            <h3 className="text-[15px] font-semibold text-[#131f35]">{group.title}</h3>
            {group.lines.map((line) => <p key={line} className="mt-1 text-sm text-[#586478]">{line}</p>)}
          </div>
        ))}
      </div>
    </section>
  );
}

function SendingTo({ message }: { message: Message }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#131f35]">Sending to</h2>
        <p className="mt-2 text-[15px] font-medium text-[#131f35]">{message.phone || "No number"}</p>
        <p className="mt-1 text-sm text-[#586478]">{message.phone ? "Number saved for" : "No number is saved for"} {message.parentName || `${message.studentName}'s parent`}</p>
      </div>
      <div className="border-t border-[#e2e6ee] pt-4">
        <h2 className="text-lg font-semibold text-[#131f35]">Parent&apos;s private link</h2>
        <p className="mt-2 text-sm leading-6 text-[#586478]">The message includes this link. A new phone can open it for 48 hours, with the last 4 digits of this number. After that, the phone is remembered.</p>
        <a href={message.parentLink} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[15px] font-medium text-[#1448b0] hover:underline">See what the parent sees</a>
        <p className="mb-1 mt-4 text-sm leading-6 text-[#586478]">Did the link go to the wrong person, or is it locked?</p>
        <NewParentLink reset={() => resetParentLink(message.studentId)} />
      </div>
    </section>
  );
}

/** automatic: the school has connected its own WhatsApp number, so the app can send by itself. */
export function MessagesView({ latest, toWrite, openId, openFilter, automatic }: { latest: Message[]; toWrite: string[]; openId: string | null; openFilter: Filter; automatic: boolean }) {
  // The server sends a new list after every action. Between those, a changed message is replaced here.
  const [seen, setSeen] = useState(latest);
  const [messages, setMessages] = useState(latest);
  if (seen !== latest) {
    setSeen(latest);
    setMessages(latest);
  }

  const [first] = useState(() => {
    const asked = latest.find((message) => message.id === openId) ?? (openFilter === "all" ? undefined : latest.find((message) => inFilter(message, openFilter)));
    const isDraft = (kind: Kind) => (message: Message) => message.kind === kind && message.status === "draft";
    // Absence alerts are the urgent ones, so they open first.
    return { asked, message: asked ?? latest.find(isDraft("absence")) ?? latest.find(isDraft("progress")) ?? latest[0] };
  });
  const [kind, setKind] = useState<Kind>(first.message?.kind ?? "progress");
  const [selectedId, setSelectedId] = useState<string | null>(first.message?.id ?? null);
  const [openOnPhone, setOpenOnPhone] = useState(Boolean(first.asked)); // a phone shows the list or one message
  const [edit, setEdit] = useState<{ summary: string; tip: string } | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [failed, setFailed] = useState(false);
  const [sendMany, setSendMany] = useState<string[] | null>(null); // the messages of the list when it was opened
  const [filter, setFilter] = useState<Filter>(openFilter);
  const [search, setSearch] = useState("");
  const [unfolded, setUnfolded] = useState<string[]>([]); // students whose earlier messages are open
  const [editedIds, setEditedIds] = useState<string[]>([]);

  const list = messages.filter((message) => message.kind === kind);
  const selected = list.find((message) => message.id === selectedId) ?? list[0] ?? null;
  const found = list.filter((message) => inFilter(message, filter) && inSearch(message, search));
  // A message that was just approved stays in the list until the teacher opens another one.
  const shownList = list.filter((message) => inSearch(message, search) && (inFilter(message, filter) || message.id === selected?.id));
  const groups = byStudent(shownList);
  const busy = task !== null;
  const drafts = (of: Kind) => messages.filter((message) => message.kind === of && message.status === "draft").length;

  const unsaved = Boolean(edit && selected && (edit.summary !== selected.summary || edit.tip !== (selected.tip ?? "")));
  useWarnBeforeLeaving(unsaved);
  const mayLeaveEdit = () => !unsaved || window.confirm("Leave without saving? Your changes will be lost.");

  function show(message: Message | null, onPhone: boolean) {
    setSelectedId(message?.id ?? null);
    setOpenOnPhone(onPhone);
    setEdit(null);
    setFailed(false);
  }

  function showFilter(next: Filter) {
    setFilter(next);
    const first = list.find((message) => inFilter(message, next) && inSearch(message, search));
    if (first && !(selected && inFilter(selected, next))) show(first, false);
  }

  function showKind(next: Kind) {
    setKind(next);
    setFilter("all");
    const ofKind = messages.filter((message) => message.kind === next);
    show(ofKind.find((message) => message.status === "draft") ?? ofKind[0] ?? null, false);
  }

  const replace = (changed: Message) => setMessages((now) => now.map((message) => (message.id === changed.id ? changed : message)));

  async function run(name: Task, work: () => Promise<void>) {
    if (busy) return;
    setTask(name);
    setFailed(false);
    try {
      await work();
    } catch {
      setFailed(true);
    } finally {
      setTask(null);
    }
  }

  function switchLanguage(message: Message, language: Lang) {
    if (message.language === language) return;
    const losses = [
      editedIds.includes(message.id) ? "Your own changes will be lost." : "",
      isApproved(message) ? "You will need to approve the new message." : "",
    ].filter(Boolean);
    if (losses.length > 0 && !window.confirm(`Write this message again in ${language === "ur" ? "Urdu" : "English"}? ${losses.join(" ")}`)) return;
    void run("language", async () => {
      replace(await changeLanguage(message.id, language));
      setEditedIds((ids) => ids.filter((id) => id !== message.id));
    });
  }

  function saveEdit(message: Message, text: { summary: string; tip: string }) {
    void run("save", async () => {
      replace(await saveMessageEdit(message.id, text.summary, message.kind === "absence" ? null : text.tip));
      setEditedIds((ids) => [...ids, message.id]);
      setEdit(null);
    });
  }

  function remove(message: Message) {
    if (!window.confirm(`Delete this message about ${message.studentName}? The student's marks and attendance stay.`)) return;
    const index = list.findIndex((item) => item.id === message.id);
    const next = list[index + 1] ?? list[index - 1] ?? null;
    void run("skip", async () => {
      await skipMessage(message.id);
      setMessages((now) => now.filter((item) => item.id !== message.id));
      show(next, openOnPhone && next !== null);
    });
  }

  function openedInWhatsApp(message: Message) {
    replace({ ...message, status: "sent" });
    markOpened(message.id).catch(() => setFailed(true));
  }

  const tab = (of: Kind, label: string) => (
    <button
      type="button"
      aria-pressed={kind === of}
      disabled={busy}
      onClick={() => { if (mayLeaveEdit()) showKind(of); }}
      className={`h-10 flex-1 rounded-[8px] px-2 text-[15px] font-medium ${kind === of ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478]"}`}
    >
      {label} {drafts(of)}
    </button>
  );

  function renderDelete(message: Message) {
    return (
      <button type="button" disabled={busy} onClick={() => remove(message)} className="w-full py-1 text-[15px] font-medium text-[#b02a2d] disabled:opacity-50 md:w-auto md:px-3">
        Delete<span className="md:hidden"> this message</span>
      </button>
    );
  }

  function renderLanguageSwitch(message: Message) {
    return (
      <div role="group" aria-label="Message language" className="flex w-full rounded-[10px] bg-[#edf1f8] p-1 md:w-auto">
        {(["ur", "en"] as const).map((language) => (
          <button
            key={language}
            type="button"
            aria-pressed={message.language === language}
            disabled={busy}
            onClick={() => switchLanguage(message, language)}
            className={`h-9 flex-1 rounded-[7px] px-4 text-[15px] font-medium ${message.language === language ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478]"}`}
          >
            {language === "ur" ? "Urdu" : "English"}
          </button>
        ))}
      </div>
    );
  }

  function renderVoice(message: Message) {
    if (task === "language") return null;
    if (!isApproved(message)) return <p className="mt-4 text-sm text-[#586478]">After you approve, you can make a voice note.</p>;
    return (
      <div className="mt-6">
        <h3 className="mb-3 text-[17px] font-semibold text-[#131f35]">{message.language === "ur" ? "Urdu" : "English"} voice note</h3>
        {message.voiceUrl ? (
          <>
            <VoicePlayer key={message.voiceUrl} src={message.voiceUrl} language="en" />
            <p className="mt-3 text-sm text-[#586478]">The parent can play this on their page.</p>
          </>
        ) : task === "voice" ? (
          <p role="status" className="flex items-center gap-3 text-[15px] text-[#586478]"><Spinner />Making the voice note</p>
        ) : (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void run("voice", async () => replace(await makeVoice(message.id)))} className="h-[46px] rounded-[10px] px-5">
            Make voice note
          </Button>
        )}
      </div>
    );
  }

  const bar = "fixed inset-x-0 bottom-0 z-20 flex flex-row-reverse flex-wrap items-center gap-3 border-t border-[#e2e6ee] bg-white px-[22px] py-3 md:static md:mt-6 md:flex-row md:border-0 md:p-0";
  const barButton = "h-[52px] flex-1 whitespace-nowrap rounded-[10px] px-3 text-[15px] md:px-5 md:h-[46px] md:flex-none";

  function renderMessage(message: Message) {
    const approved = isApproved(message);
    return (
      <section className="min-w-0">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label={edit ? "Back to the message" : "Back to messages"} disabled={busy} onClick={() => { if (!edit) setOpenOnPhone(false); else if (mayLeaveEdit()) setEdit(null); }} className="-ml-2 p-2 text-[#1957d2] md:hidden"><BackArrow /></button>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold text-[#131f35]">{edit ? <span className="md:hidden">Edit message</span> : null}<span className={edit ? "hidden md:inline" : ""}>To {message.parentName || `${message.studentName}'s parent`}</span></h2>
              <p className={`text-sm text-[#586478] ${edit ? "hidden md:block" : ""}`}>Parent of {message.studentName}</p>
            </div>
          </div>
          {edit ? (approved ? <ApprovedTag message={message} /> : null) : (
            <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
              {approved ? <ApprovedTag message={message} /> : null}
              {renderLanguageSwitch(message)}
            </div>
          )}
        </header>

        {failed ? <p role="alert" className="mb-4 rounded-[10px] bg-[#feebe9] px-4 py-3 text-[15px] text-[#b02a2d]">Something went wrong. Your text is still here. Check your internet and try again.</p> : null}

        {message.reply === "talk" && !edit ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#ffeed3] px-4 py-3">
            <p className="text-[15px] text-[#131f35]">This parent wants to talk to you. Their number is {message.phone}.</p>
            <button type="button" disabled={busy} onClick={() => void run("talked", async () => replace(await markTalked(message.id)))} className="text-[15px] font-medium text-[#1448b0] hover:underline disabled:opacity-50">{task === "talked" ? "Saving..." : "I talked to them"}</button>
          </div>
        ) : null}

        {edit ? (
          <form onSubmit={(event) => { event.preventDefault(); saveEdit(message, edit); }}>
            <div className="space-y-4">
              <p {...textDirection(message.language)} className={`whitespace-pre-line text-[#586478] ${textStyle(message.language)}`}>{message.greeting}</p>
              <div className="space-y-2">
                <Label htmlFor="edit-summary" className="text-[15px] text-[#131f35]">About {shortName(message.studentName)}</Label>
                <Textarea id="edit-summary" required maxLength={1500} value={edit.summary} onChange={(event) => setEdit({ ...edit, summary: event.target.value })} {...textDirection(message.language)} className={`min-h-[126px] rounded-[10px] bg-white px-4 py-3 text-base md:text-base ${textStyle(message.language)}`} />
              </div>
              {message.kind === "progress" ? (
                <div className="space-y-2">
                  <Label htmlFor="edit-tip" className="text-[15px] text-[#131f35]">What to do at home</Label>
                  <Textarea id="edit-tip" required maxLength={1500} value={edit.tip} onChange={(event) => setEdit({ ...edit, tip: event.target.value })} {...textDirection(message.language)} className={`min-h-[110px] rounded-[10px] bg-white px-4 py-3 text-base md:text-base ${textStyle(message.language)}`} />
                </div>
              ) : null}
              <p {...textDirection(message.language)} className={`text-[#586478] ${textStyle(message.language)}`}>{message.signOff}</p>
            </div>
            <div className={bar}>
              <Button type="submit" disabled={busy || !edit.summary.trim() || (message.kind === "progress" && !edit.tip.trim())} className={barButton}>{task === "save" ? "Saving..." : "Save changes"}</Button>
              <Button type="button" variant="outline" onClick={() => setEdit(null)} disabled={busy} className={barButton}>Cancel</Button>
            </div>
            <p className="mt-3 text-sm text-[#586478]">After saving, read it once more and approve it.</p>
          </form>
        ) : (
          <>
            <div className="rounded-[16px] bg-[#f7f9fd] p-5 md:p-6">
              {task === "language" ? (
                <p role="status" className="flex items-center gap-3 text-[15px] text-[#586478]"><Spinner />Writing the message again. This can take up to a minute.</p>
              ) : (
                <p {...textDirection(message.language)} className={`whitespace-pre-line text-[#131f35] [overflow-wrap:anywhere] ${textStyle(message.language)}`}>{message.body}</p>
              )}
            </div>
            {renderVoice(message)}
            {approved ? (
              <>
                <div className={bar}>
                  {automatic && message.status === "approved" && message.waLink ? (
                    <Button type="button" disabled={busy} onClick={() => void run("send", async () => (await sendOnWhatsApp([message.id])).forEach(replace))} className={barButton}><PlaneIcon />{task === "send" ? "Sending..." : "Send on WhatsApp"}</Button>
                  ) : null}
                  {message.waLink ? <a href={message.waLink} target="_blank" rel="noreferrer" onClick={() => openedInWhatsApp(message)} className={`inline-flex items-center justify-center gap-2 font-medium ${automatic ? "border border-[#cdd3df] bg-white text-[#131f35] hover:bg-[#f7f9fd]" : "bg-[#1957d2] text-white hover:bg-[#1448b0]"} ${barButton}`}>{automatic ? null : <PlaneIcon />}Open WhatsApp</a> : null}
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setEdit({ summary: message.summary, tip: message.tip ?? "" })} className={barButton}><PencilIcon /><span>Edit<span className="hidden md:inline"> again</span></span></Button>
                  {renderDelete(message)}
                </div>
                {message.whatsapp?.status === "failed" ? <p role="alert" className="mt-3 text-sm text-[#b02a2d]">{message.whatsapp.error}</p> : null}
                <p className="mt-3 text-sm text-[#586478]">{message.alerted ? "The parent's phone got an alert for this message. " : ""}{message.waLink ? (automatic ? "Send on WhatsApp uses the school's number. Open WhatsApp uses your own." : "WhatsApp opens with this message ready. You tap send there.") : "This parent has no WhatsApp number saved. Ask your school office to add it."}</p>
              </>
            ) : (
              <>
                <div className={bar}>
                  <Button type="button" disabled={busy} onClick={() => void run("approve", async () => replace(await approveMessage(message.id)))} className={barButton}><SmallCheck />{task === "approve" ? "Approving..." : <span>Approve<span className="hidden md:inline"> message</span></span>}</Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setEdit({ summary: message.summary, tip: message.tip ?? "" })} className={barButton}><PencilIcon />Edit</Button>
                  {renderDelete(message)}
                </div>
                <p className="mt-3 hidden text-sm text-[#586478] md:block">After you approve, you can open WhatsApp and send it.</p>
              </>
            )}
          </>
        )}
      </section>
    );
  }

  function renderRow(message: Message) {
    const isSelected = selected?.id === message.id;
    return (
      <button
        key={message.id}
        type="button"
        aria-current={isSelected ? "true" : undefined}
        disabled={busy}
        onClick={() => { if (mayLeaveEdit()) show(message, true); }}
        className={`flex w-full flex-wrap items-center gap-x-3 gap-y-2 py-3 text-left md:rounded-[12px] md:px-3 ${isSelected ? "md:bg-[#e6efff]" : "md:hover:bg-[#f7f9fd]"}`}
      >
        <span className="min-w-0 flex-1 basis-32">
          <span className="block truncate text-[15px] font-semibold text-[#131f35]">{message.studentName}</span>
          <span className="mt-0.5 block truncate text-sm text-[#586478]">{message.reason}</span>
          {message.kind === "progress" ? <span className="block text-[13px] text-[#586478]">{shortDate(todayInPakistan(new Date(message.writtenAt)))}</span> : null}
        </span>
        <ApprovedTag message={message} />
        {!isApproved(message) ? <span className="text-[15px] font-medium text-[#1448b0] md:hidden">Review</span> : null}
      </button>
    );
  }

  const phoneDetail = openOnPhone && selected !== null;
  const toSend = found.filter(canSend);

  if (sendMany) {
    return (
      <main className="mx-auto max-w-[1280px] px-[22px] py-6 md:py-8">
        <SendMany messages={list.filter((message) => sendMany.includes(message.id))} automatic={automatic} onApproved={(approved) => approved.forEach(replace)} onOpened={openedInWhatsApp} onClose={() => { setSendMany(null); setOpenOnPhone(false); }} />
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-36 md:pb-10">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-[22px] pt-5 md:grid-cols-[250px_minmax(0,1fr)] md:pt-8 min-[1440px]:grid-cols-[290px_minmax(0,1fr)_260px]">
        <section className={`min-w-0 ${phoneDetail ? "hidden md:block" : ""}`}>
          <div className="mb-5 flex items-center gap-3">
            <Link href="/teacher" aria-label="Back to the class" className="-ml-2 p-2 text-[#1957d2] md:hidden"><BackArrow /></Link>
            <PageTitle icon={MessageSquareText} tone="amber">Messages</PageTitle>
          </div>
          <div className="flex rounded-[10px] bg-[#edf1f8] p-1">{tab("absence", "Absent")}{tab("progress", "Progress")}</div>
          <p className="mt-3 text-sm text-[#586478] md:hidden">Nothing is sent until you approve.</p>
          {list.length > 1 ? (
            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-[#586478]" />
                <Input type="search" aria-label="Search messages" placeholder="Student, parent or topic" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} className="h-[44px] rounded-[10px] bg-white pl-10 text-base" />
              </div>
              <select aria-label="Show" value={filter} disabled={busy} onChange={(event) => { if (mayLeaveEdit()) showFilter(event.target.value as Filter); }} className="h-[44px] w-full rounded-[10px] border border-input bg-white px-3 text-[15px] text-[#131f35] outline-none focus-visible:border-[#1957d2] focus-visible:ring-2 focus-visible:ring-[#1957d2]/20">
                {(Object.keys(FILTERS) as Filter[]).map((f) => <option key={f} value={f}>{FILTERS[f]} ({list.filter((message) => inFilter(message, f)).length})</option>)}
              </select>
            </div>
          ) : null}
          {toSend.length > 1 ? <Button type="button" variant="outline" disabled={busy} onClick={() => { if (mayLeaveEdit()) { setEdit(null); setSendMany(toSend.map((message) => message.id)); } }} className="mt-4 h-[46px] w-full rounded-[10px]">Send many together</Button> : null}
          {list.length === 0 ? <p className="mt-5 text-[15px] text-[#586478]">{kind === "absence" ? "No absence alerts." : "No progress messages yet."}</p> : null}
          {list.length > 0 && shownList.length === 0 ? <p role="status" className="mt-5 text-[15px] text-[#586478]">No message matches. <button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className="font-medium text-[#1448b0] hover:underline">Show all</button></p> : null}
          <ul className="mt-4 divide-y divide-[#e2e6ee] md:space-y-1 md:divide-y-0">
            {groups.map(({ studentId, shown, earlier }) => {
              const isOpen = unfolded.includes(studentId) || filter !== "all" || earlier.some((message) => message.id === selected?.id);
              return (
                <li key={studentId}>
                  {(isOpen ? [...shown, ...earlier] : shown).map((message) => renderRow(message))}
                  {earlier.length > 0 && !isOpen ? (
                    <button type="button" aria-expanded={false} aria-label={`Show ${earlier.length} earlier about ${shown[0].studentName}`} onClick={() => setUnfolded([...unfolded, studentId])} className="pb-3 text-sm font-medium text-[#1448b0] hover:underline md:px-3 md:pb-2">{earlier.length} earlier</button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {kind === "progress" && toWrite.length > 0 ? (
            <div className="mt-5">
              <WriteMessagesPanel
                studentIds={toWrite}
                onWritten={(written) => {
                  setFilter("all");
                  setSearch("");
                  setMessages((now) => [...now.filter((message) => !written.some((item) => item.id === message.id)), ...written]);
                  show(written[0] ?? null, false);
                }}
              />
            </div>
          ) : null}
        </section>

        <div className={`min-w-0 ${phoneDetail ? "" : "hidden md:block"}`}>{selected ? renderMessage(selected) : null}</div>

        {selected ? (
          <aside className={`min-w-0 md:col-start-2 min-[1440px]:col-start-3 ${phoneDetail && !edit ? "" : "hidden md:block"}`}>
            {isApproved(selected) && !edit ? <SendingTo message={selected} /> : <Facts message={selected} />}
          </aside>
        ) : null}
      </div>
    </main>
  );
}
