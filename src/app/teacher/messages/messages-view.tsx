"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoicePlayer } from "@/components/ui/voice-player";
import { ErrorCard } from "@/components/error-card";
import { WriteMessagesAction, WritingMessagesCard } from "@/components/write-messages-action";
import { approveMessage, changeLanguage, markOpened, saveMessageEdit, skipMessage } from "@/lib/actions";
import type { Lang, Message } from "@/lib/types";

type MessageKind = "absence" | "progress";
type MessageScreen = "list" | "review" | "edit" | "approved" | "writing";
type MessageState = {
  screen: MessageScreen;
  kind: MessageKind;
  selectedId: string | null;
  language: Lang;
  messages: Message[];
  busy: boolean;
  error: boolean;
  editSummary: string;
  editTip: string;
  editFrom: "review" | "approved";
  editedIds: string[];
  openedIds: string[];
};

const FORCE_WRITING_STATE = false;
const FORCE_EMPTY_MESSAGES_STATE = false;
const LANGUAGE_CONFIRMATION = "[Change language and replace your edited message?]";
const SAMPLE_VOICE_URL = "/made-up/ali-hassan-urdu-voice.mp3";

const englishCopy: Record<string, { greeting: string; summary: string; tip: string | null; signOff: string }> = {
  "progress-1": {
    greeting: "Assalam o Alaikum Hassan Raza Sahib,",
    summary: "Ali is doing fine in Science and English, but he finds Fractions in Maths difficult. He got 3 out of 10 in both quizzes.",
    tip: "Today at home, cut a roti into four equal parts and ask Ali how many parts make half a roti.",
    signOff: "Miss Ayesha",
  },
  "progress-2": { greeting: "Assalam o Alaikum,", summary: "Ahmed can make more progress with his attendance and marks. Please keep an eye on how he is doing.", tip: "Today, ask Ahmed what he learned at school.", signOff: "Miss Ayesha" },
  "progress-3": { greeting: "Assalam o Alaikum,", summary: "Saad is doing fine in other subjects, but he finds Fractions in Maths difficult.", tip: "Today, practise a few fractions questions with Saad.", signOff: "Miss Ayesha" },
  "progress-4": { greeting: "Assalam o Alaikum,", summary: "Hamza is doing fine in English, but he needs more practice with Tenses.", tip: "Today, ask Hamza to write three sentences.", signOff: "Miss Ayesha" },
  "progress-5": { greeting: "Assalam o Alaikum,", summary: "Daniyal needs more practice with Tenses in English.", tip: "Today, practise a few sentences with Daniyal.", signOff: "Miss Ayesha" },
  "absence-1": { greeting: "Assalam o Alaikum,", summary: "Ali Hassan is absent from school on Friday 18 December. If there is any problem, please tell us on this number.", tip: null, signOff: "Miss Ayesha" },
  "absence-2": { greeting: "Assalam o Alaikum,", summary: "Ahmed Bilal is absent from school on Friday 18 December. If there is any problem, please tell us on this number.", tip: null, signOff: "Miss Ayesha" },
};

function messageBody(message: Message) {
  return [message.greeting, message.summary, message.tip, message.signOff].filter((part): part is string => Boolean(part)).join("\n");
}

function makeWhatsAppLink(message: Message) {
  const phone = message.phone.replace(/\D/g, "");
  const outgoingText = `${messageBody(message)}\n${message.parentLink}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(outgoingText)}`;
}

function SmallCheck() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PencilIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m13 4 3 3M4 16l3.3-.7L16 6.6 13.4 4 4.7 12.7 4 16Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PlaneIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4"><path d="m3 9 13-6-4.5 14-2.7-5.8L3 9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M8.8 11.2 16 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

export function MessagesView({ initialMessages, initialAbsentCount, studentIdsToWrite }: { initialMessages: Message[]; initialAbsentCount: number; studentIdsToWrite: string[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryState = searchParams.get("state");
  const forceWriting = FORCE_WRITING_STATE || queryState === "writing";
  const forceEmpty = FORCE_EMPTY_MESSAGES_STATE || queryState === "empty";
  const lastAction = useRef<(() => Promise<void>) | null>(null);
  const initialProgress = initialMessages.find((message) => message.kind === "progress");
  const [page, setPage] = useState<MessageState>({
    screen: FORCE_WRITING_STATE ? "writing" : "list",
    kind: "progress",
    selectedId: initialProgress?.id ?? null,
    language: "ur",
    messages: initialMessages,
    busy: false,
    error: false,
    editSummary: "",
    editTip: "",
    editFrom: "review",
    editedIds: [],
    openedIds: [],
  });

  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches && initialAbsentCount > 0) {
      const firstAbsent = initialMessages.find((message) => message.kind === "absence");
      if (firstAbsent) setPage((current) => ({ ...current, kind: "absence", selectedId: firstAbsent.id, screen: "list" }));
    }
  }, [initialAbsentCount, initialMessages]);

  const selectedMessage = forceEmpty ? null : page.messages.find((message) => message.id === page.selectedId) ?? null;
  const voiceMode = searchParams.get("voice");
  const selected = selectedMessage ? {
    ...selectedMessage,
    voiceUrl: voiceMode === "none"
      ? null
      : voiceMode === "sample" && selectedMessage.studentName === "Ali Hassan" && selectedMessage.language === "ur"
        ? SAMPLE_VOICE_URL
        : selectedMessage.voiceUrl,
  } : null;
  const filtered = forceEmpty ? [] : page.messages.filter((message) => message.kind === page.kind);
  const progressDraftCount = forceEmpty ? 0 : page.messages.filter((message) => message.kind === "progress" && message.status === "draft").length;
  const absenceDraftCount = forceEmpty ? 0 : page.messages.filter((message) => message.kind === "absence" && message.status === "draft").length;
  const desktopScreen = page.screen === "list" ? (selected?.status === "approved" ? "approved" : "review") : page.screen;
  const isUrdu = page.language === "ur";

  function retryLastAction() {
    if (lastAction.current) void lastAction.current();
    else router.refresh();
  }

  function finishWriting() {
    router.replace("/teacher/messages");
    router.refresh();
  }

  function chooseKind(kind: MessageKind) {
    const next = page.messages.find((message) => message.kind === kind) ?? null;
    setPage((current) => ({ ...current, kind, selectedId: next?.id ?? null }));
  }

  function openMessage(message: Message) {
    setPage((current) => ({ ...current, selectedId: message.id, language: message.language, screen: message.status === "approved" ? "approved" : "review", error: false }));
  }

  function beginEdit(from: "review" | "approved") {
    if (!selected) return;
    setPage((current) => ({ ...current, screen: "edit", editFrom: from, editSummary: selected.summary, editTip: selected.tip ?? "", error: false }));
  }

  function cancelEdit() {
    setPage((current) => ({ ...current, screen: page.editFrom, editSummary: selected?.summary ?? "", editTip: selected?.tip ?? "", error: false }));
  }

  async function saveEdit() {
    if (!selected || page.busy) return;
    lastAction.current = () => saveEdit();
    setPage((current) => ({ ...current, busy: true, error: false }));
    try {
      await saveMessageEdit(selected.id, page.editSummary, selected.kind === "absence" ? null : page.editTip);
      const summary = page.editSummary;
      const tip = selected.kind === "absence" ? null : page.editTip;
      const updatedBody = [selected.greeting, summary, tip, selected.signOff].filter((part): part is string => Boolean(part)).join("\n");
      setPage((current) => ({
        ...current,
        busy: false,
        screen: "review",
        editedIds: current.editedIds.includes(selected.id) ? current.editedIds : [...current.editedIds, selected.id],
        messages: current.messages.map((message) => message.id === selected.id ? { ...message, summary, tip, body: updatedBody, status: "draft", waLink: null } : message),
      }));
    } catch {
      setPage((current) => ({ ...current, busy: false, error: true }));
    }
  }

  async function changeMessageLanguage(language: Lang) {
    if (!selected || selected.language === language || page.busy) return;
    const hasEdited = page.editedIds.includes(selected.id) || (page.screen === "edit" && (page.editSummary !== selected.summary || page.editTip !== (selected.tip ?? "")));
    if (hasEdited && !window.confirm(LANGUAGE_CONFIRMATION)) return;
    lastAction.current = () => changeMessageLanguage(language);
    setPage((current) => ({ ...current, busy: true, error: false }));
    try {
      await changeLanguage(selected.id, language);
      const translated = language === "en"
        ? englishCopy[selected.id]
        : {
            greeting: initialMessages.find((message) => message.id === selected.id)?.greeting ?? "السلام علیکم،",
            summary: initialMessages.find((message) => message.id === selected.id)?.summary ?? selected.summary,
            tip: initialMessages.find((message) => message.id === selected.id)?.tip ?? null,
            signOff: initialMessages.find((message) => message.id === selected.id)?.signOff ?? "مس عائشہ",
          };
      if (!translated) return;
      const body = [translated.greeting, translated.summary, translated.tip, translated.signOff].filter((part): part is string => Boolean(part)).join("\n");
      setPage((current) => ({
        ...current,
        language,
        busy: false,
        editSummary: translated.summary,
        editTip: translated.tip ?? "",
        editedIds: current.editedIds.filter((id) => id !== selected.id),
        messages: current.messages.map((message) => message.id === selected.id ? { ...message, ...translated, language, body, status: "draft", waLink: null } : message),
      }));
    } catch {
      setPage((current) => ({ ...current, busy: false, error: true }));
    }
  }

  async function approveSelected() {
    if (!selected || page.busy) return;
    lastAction.current = () => approveSelected();
    setPage((current) => ({ ...current, busy: true, error: false }));
    try {
      const result = await approveMessage(selected.id);
      const waLink = makeWhatsAppLink(selected);
      setPage((current) => ({
        ...current,
        busy: false,
        screen: "approved",
        messages: current.messages.map((message) => message.id === selected.id ? { ...message, status: result.status, waLink } : message),
      }));
    } catch {
      setPage((current) => ({ ...current, busy: false, error: true }));
    }
  }

  async function skipSelected() {
    if (!selected || page.busy) return;
    lastAction.current = () => skipSelected();
    setPage((current) => ({ ...current, busy: true, error: false }));
    try {
      const currentIndex = filtered.findIndex((message) => message.id === selected.id);
      const next = filtered[currentIndex + 1] ?? filtered[currentIndex - 1] ?? null;
      await skipMessage(selected.id);
      setPage((current) => ({
        ...current,
        busy: false,
        screen: next ? (next.status === "approved" ? "approved" : "review") : "list",
        selectedId: next?.id ?? null,
        messages: current.messages.filter((message) => message.id !== selected.id),
      }));
    } catch {
      setPage((current) => ({ ...current, busy: false, error: true }));
    }
  }

  async function openWhatsApp() {
    if (!selected) return;
    lastAction.current = () => openWhatsApp();
    setPage((current) => ({ ...current, openedIds: current.openedIds.includes(selected.id) ? current.openedIds : [...current.openedIds, selected.id] }));
    try {
      await markOpened(selected.id);
    } catch {
      setPage((current) => ({ ...current, error: true }));
    }
  }

  function renderLanguageSwitch() {
    return (
      <div className="flex rounded-[9px] bg-[#f1f3f6] p-1" aria-label="Message language">
        {(["ur", "en"] as const).map((language) => (
          <button key={language} type="button" aria-pressed={page.language === language} disabled={page.busy} onClick={() => void changeMessageLanguage(language)} className={`h-9 rounded-[7px] px-3 text-sm font-medium ${page.language === language ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478]"}`}>
            {language === "ur" ? "Urdu" : "English"}
          </button>
        ))}
      </div>
    );
  }

  function renderTabs() {
    return (
      <div className="flex rounded-[10px] bg-[#f1f3f6] p-1">
        <button type="button" aria-pressed={page.kind === "absence"} onClick={() => chooseKind("absence")} className={`h-10 flex-1 rounded-[8px] px-2 text-sm font-medium ${page.kind === "absence" ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478]"}`}>Absent {absenceDraftCount}</button>
        <button type="button" aria-pressed={page.kind === "progress"} onClick={() => chooseKind("progress")} className={`h-10 flex-1 rounded-[8px] px-2 text-sm font-medium ${page.kind === "progress" ? "bg-white text-[#131f35] shadow-sm" : "text-[#586478]"}`}>Progress {progressDraftCount}</button>
      </div>
    );
  }

  function renderList(phone = false) {
    return (
      <section className={phone ? "" : "min-w-0"}>
        {!phone ? <h1 className="mb-5 text-[26px] font-bold text-[#131f35]">Messages</h1> : null}
        {renderTabs()}
        {phone ? <p className="mt-3 text-sm text-[#586478]">Nothing is sent until you approve.</p> : null}
        <ul className="mt-4 space-y-1">
          {filtered.map((message) => (
            <li key={message.id}>
              {phone ? (
                <div className={`flex items-center gap-3 rounded-[10px] px-3 py-3 ${selected?.id === message.id && page.screen !== "list" ? "bg-[#e6efff]" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#131f35]">{message.studentName}</p>
                    <p className="mt-1 truncate text-xs text-[#6c7688]">{message.reason}</p>
                  </div>
                  {message.status === "approved" ? <span className="rounded-full bg-[#e4f5e9] px-2 py-1 text-[11px] font-medium text-[#236b37]">Approved</span> : null}
                  <button type="button" onClick={() => openMessage(message)} className="shrink-0 text-sm font-medium text-[#1957d2]">Review</button>
                </div>
              ) : (
                <button type="button" onClick={() => openMessage(message)} className={`flex w-full items-center gap-2 rounded-[10px] px-3 py-3 text-left ${selected?.id === message.id ? "bg-[#e6efff]" : "hover:bg-[#f7f9fd]"}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#131f35]">{message.studentName}</span>
                    <span className="mt-1 block truncate text-xs text-[#6c7688]">{message.reason}</span>
                  </span>
                  {message.status === "approved" ? <span className="rounded-full bg-[#e4f5e9] px-2 py-1 text-[11px] font-medium text-[#236b37]">Approved</span> : null}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderedMessageBox(showParentLink: boolean) {
    if (!selected) return <div className="min-h-40 rounded-[14px] bg-[#f1f3f6]" />;
    const content = page.language === "ur"
      ? <p dir="rtl" lang="ur" className="whitespace-pre-line text-right font-urdu text-[16px] leading-[2.2] text-[#131f35]">{messageBody(selected)}</p>
      : <p dir="ltr" lang="en" className="whitespace-pre-line text-left text-[16px] leading-7 text-[#131f35]">{messageBody(selected)}</p>;
    return (
      <div className="rounded-[14px] bg-[#f1f3f6] p-5 md:p-6">
        {content}
        {showParentLink ? (
          <div className={`mt-2 ${isUrdu ? "text-right" : "text-left"}`}>
            <a href={selected.parentLink} target="_blank" rel="noreferrer" dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`font-medium text-[#1957d2] underline underline-offset-2 ${isUrdu ? "font-urdu leading-[2.2]" : ""}`}>
              {isUrdu ? "علی کا مکمل ریکارڈ دیکھیں" : "See Ali's full record"}
            </a>
          </div>
        ) : null}
      </div>
    );
  }

  function renderFacts(compact = false) {
    if (!selected) return null;
    return (
      <div className={compact ? "space-y-3" : "space-y-0"}>
        {!compact ? <><h2 className="text-base font-bold text-[#131f35]">Based on</h2><p className="mt-1 text-sm text-[#768092]">Facts from your register</p></> : <h2 className="mb-2 text-base font-bold text-[#131f35]">Based on</h2>}
        <div className={compact ? "space-y-2" : "mt-4"}>
          {selected.facts.map((group, index) => {
            const compactText = group.title === "Attendance"
              ? `${group.title}: ${group.lines[0]?.replace(" present", "") ?? ""}`
              : selected.kind === "absence" && index === 0
                ? "Marked absent on Friday 18 December"
                : `${group.title}: ${group.lines.map((line) => line.replace(/^Quiz \d+: /, "")).join(", ")}`;
            return (
              <div key={`${group.title}-${index}`} className={`border-t border-[#e4e8ef] py-3 ${compact ? "first:border-t-0 first:pt-0" : ""}`}>
                {compact
                  ? <p className="text-sm text-[#536074]">{compactText}</p>
                  : <><h3 className="text-sm font-semibold text-[#131f35]">{group.title}</h3>{group.lines.map((line) => <p key={line} className="mt-1 text-sm leading-5 text-[#6c7688]">{line}</p>)}</>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function errorLine() {
    return page.error ? <div className="mb-5"><ErrorCard onRetry={retryLastAction} retrying={page.busy} /></div> : null;
  }

  function renderReviewScreen(screen: "review" | "edit" | "approved", phone = false) {
    if (!selected) return <div className="min-h-40" />;
    const isEdit = screen === "edit";
    const isApproved = screen === "approved";
    return (
      <section className="min-w-0">
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {phone ? (
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Back to messages" onClick={() => setPage((current) => ({ ...current, screen: isEdit ? current.editFrom : "list" }))} className="text-[#1957d2]">{"<"}</button>
                <h1 className="truncate text-lg font-bold text-[#131f35]">{isEdit ? "Edit message" : `To ${selected.parentName}`}</h1>
              </div>
            ) : (
              <>
                <h2 className="text-base font-bold text-[#131f35]">To {selected.parentName}</h2>
                <p className="mt-1 text-sm text-[#768092]">Parent of {selected.studentName}</p>
              </>
            )}
          </div>
          {isApproved ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e4f5e9] px-2.5 py-1 text-xs font-medium text-[#236b37]"><SmallCheck />Approved</span> : renderLanguageSwitch()}
        </header>
        {errorLine()}

        {isEdit ? (
          <div className="space-y-4">
            <p dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`whitespace-pre-line text-sm leading-[2.2] text-[#131f35] ${isUrdu ? "text-right font-urdu" : "text-left"}`}>{selected.greeting}</p>
            <div className="space-y-2">
              <Label htmlFor="edit-summary" className="text-sm font-semibold text-[#131f35]">About Ali</Label>
              <Textarea id="edit-summary" value={page.editSummary} onChange={(event) => setPage((current) => ({ ...current, editSummary: event.target.value }))} dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-[126px] rounded-[10px] border-[#d7dde8] bg-white focus-visible:border-[#1957d2] ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left"}`} />
            </div>
            {selected.kind === "progress" ? (
              <div className="space-y-2">
                <Label htmlFor="edit-tip" className="text-sm font-semibold text-[#131f35]">What to do at home</Label>
                <Textarea id="edit-tip" value={page.editTip} onChange={(event) => setPage((current) => ({ ...current, editTip: event.target.value }))} dir={isUrdu ? "rtl" : "ltr"} lang={isUrdu ? "ur" : "en"} className={`min-h-[110px] rounded-[10px] border-[#d7dde8] bg-white focus-visible:border-[#1957d2] ${isUrdu ? "text-right font-urdu leading-[2.2]" : "text-left"}`} />
              </div>
            ) : null}
            <p dir={isUrdu && selected.kind === "progress" ? "rtl" : "ltr"} lang={isUrdu && selected.kind === "progress" ? "ur" : "en"} className={`text-sm text-[#131f35] ${isUrdu && selected.kind === "progress" ? "text-right font-urdu leading-[2.2]" : "text-left"}`}>{selected.signOff}</p>
            {!phone ? (
              <>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button type="button" onClick={() => void saveEdit()} disabled={page.busy} className="h-11 rounded-[10px] px-5">Save changes</Button>
                  <Button type="button" variant="outline" onClick={cancelEdit} disabled={page.busy} className="h-11 rounded-[10px] px-5">Cancel</Button>
                </div>
                <p className="text-xs text-[#768092]">After saving, read it once more and approve it.</p>
              </>
            ) : null}
          </div>
        ) : (
          <>
            {renderedMessageBox(isApproved)}
            {isApproved ? (
              <>
                {selected.kind === "progress" && selected.language === "ur" && selected.voiceUrl ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm font-bold text-[#131f35]">Urdu voice note</p>
                    <VoicePlayer voiceUrl={selected.voiceUrl} />
                    <p className="text-xs text-[#768092]">The parent can play this on their page.</p>
                  </div>
                ) : null}
                <p className="mt-4 text-sm text-[#768092]">WhatsApp opens with this message ready. You tap send there.</p>
              </>
            ) : (
              !phone ? (
                <>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Button type="button" onClick={() => void approveSelected()} disabled={page.busy} className="h-11 rounded-[10px] px-5"><SmallCheck />Approve message</Button>
                    <Button type="button" variant="outline" onClick={() => beginEdit("review")} disabled={page.busy} className="h-11 rounded-[10px] px-5"><PencilIcon />Edit</Button>
                    <button type="button" onClick={() => void skipSelected()} disabled={page.busy} className="px-2 py-2 text-sm font-medium text-[#586478] disabled:opacity-50">Skip</button>
                  </div>
                  <p className="mt-3 text-xs text-[#768092]">After you approve, you can open WhatsApp and send it.</p>
                </>
              ) : null
            )}
          </>
        )}

        {phone && !isEdit && !isApproved ? <div className="mt-5">{renderFacts(true)}</div> : null}

        {isApproved ? (
          !phone ? (
            <div className="mt-6 flex flex-wrap gap-3">
                    <a href={selected.waLink ?? makeWhatsAppLink(selected)} target="_blank" rel="noreferrer" onClick={() => void openWhatsApp()} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#1957d2] px-5 text-sm font-medium text-white hover:bg-[#1448b0]"><PlaneIcon />Open WhatsApp</a>
              <Button type="button" variant="outline" onClick={() => beginEdit("approved")} className="h-11 rounded-[10px] px-5">Edit again</Button>
              {page.openedIds.includes(selected.id) ? <span className="self-center text-xs text-[#66806c]">Opened in WhatsApp</span> : null}
            </div>
          ) : null
        ) : null}

        {phone && isEdit ? (
          <div className="fixed inset-x-0 bottom-0 z-20 flex gap-3 border-t border-[#e2e6ee] bg-white px-5 py-3">
            <Button type="button" variant="outline" onClick={cancelEdit} disabled={page.busy} className="h-12 flex-1 rounded-[10px]">Cancel</Button>
            <Button type="button" onClick={() => void saveEdit()} disabled={page.busy} className="h-12 flex-1 rounded-[10px]">Save changes</Button>
          </div>
        ) : null}
        {phone && !isEdit && !isApproved ? (
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-5 py-3">
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => beginEdit("review")} disabled={page.busy} className="h-12 flex-1 rounded-[10px]">Edit</Button>
              <Button type="button" onClick={() => void approveSelected()} disabled={page.busy} className="h-12 flex-1 rounded-[10px]"> <SmallCheck />Approve</Button>
            </div>
            <button type="button" onClick={() => void skipSelected()} disabled={page.busy} className="mt-2 w-full py-1 text-sm text-[#768092] disabled:opacity-50">Skip this message</button>
          </div>
        ) : null}
        {phone && isApproved ? (
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e6ee] bg-white px-5 py-3">
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => beginEdit("approved")} className="h-12 flex-1 rounded-[10px]">Edit</Button>
              <a href={selected.waLink ?? makeWhatsAppLink(selected)} target="_blank" rel="noreferrer" onClick={() => void openWhatsApp()} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#1957d2] px-5 text-sm font-medium text-white hover:bg-[#1448b0]"><PlaneIcon />Open WhatsApp</a>
            </div>
            {page.openedIds.includes(selected.id) ? <p className="mt-1 text-center text-xs text-[#66806c]">Opened in WhatsApp</p> : null}
          </div>
        ) : null}
      </section>
    );
  }

  function renderSendingPanel() {
    if (!selected) return null;
    const token = selected.parentLink.split("/").pop();
    return (
      <section className="space-y-5">
        <div>
          <h2 className="text-base font-bold text-[#131f35]">Sending to</h2>
          <p className="mt-3 text-sm font-medium text-[#131f35]">{selected.phone}</p>
          <p className="mt-1 text-sm text-[#768092]">Number saved for {selected.parentName}</p>
        </div>
        <div className="border-t border-[#e4e8ef] pt-4">
          <h2 className="text-base font-bold text-[#131f35]">Parent&apos;s private link</h2>
          <p className="mt-2 text-sm leading-6 text-[#768092]">The message includes a link to {selected.studentName}&apos;s page. It opens without a login, so send it only to this parent.</p>
          <a href={`/p/${token}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium text-[#1957d2] underline underline-offset-2">See what the parent sees</a>
        </div>
      </section>
    );
  }

  if (forceWriting || page.screen === "writing") {
    return <main className="mx-auto flex min-h-[60vh] max-w-[1280px] items-center justify-center px-[22px] py-12"><WritingMessagesCard total={studentIdsToWrite.length} /></main>;
  }

  if (forceEmpty || page.messages.length === 0) {
    return (
      <main className="min-h-[calc(100svh-68px)] bg-white px-5 py-5 md:px-8 md:py-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-5 flex items-center gap-3 md:hidden"><Link href="/teacher" aria-label="Back to Class" className="text-[#1957d2]">{"<"}</Link><h1 className="text-[25px] font-bold text-[#131f35]">Messages</h1></div>
          <h1 className="mb-5 hidden text-[26px] font-bold text-[#131f35] md:block">Messages</h1>
          <section className="mx-auto w-full max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-6 text-center shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold text-[#131f35]">{studentIdsToWrite.length} students need help</h2>
            <p className="mt-2 text-sm text-[#586478]">AI can write a message for each parent. You check them before sending.</p>
            <WriteMessagesAction
              studentIds={studentIdsToWrite}
              label={`Write ${studentIdsToWrite.length} messages`}
              onComplete={finishWriting}
              className="mt-6 h-[46px] w-full rounded-[10px] px-5 sm:w-auto"
            />
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100svh-68px)] bg-white pb-28 md:pb-8">
      <div className="mx-auto max-w-[1440px] px-5 pb-8 pt-4 md:px-8 md:pt-8">
        {page.screen === "list" ? <div className="mb-5 flex items-center gap-3 md:hidden"><Link href="/teacher" aria-label="Back to Class" className="text-[#1957d2]">{"<"}</Link><h1 className="text-[25px] font-bold text-[#131f35]">Messages</h1></div> : null}

        <div className="md:hidden">
          {page.screen === "list" ? renderList(true) : selected ? renderReviewScreen(page.screen === "edit" ? "edit" : page.screen === "approved" ? "approved" : "review", true) : renderList(true)}
        </div>

        <div className="hidden gap-7 md:grid md:grid-cols-[250px_minmax(420px,1fr)_250px] xl:grid-cols-[280px_minmax(480px,1fr)_280px]">
          {renderList()}
          {selected ? renderReviewScreen(desktopScreen as "review" | "edit" | "approved") : <div />}
          {selected ? (desktopScreen === "approved" ? renderSendingPanel() : renderFacts()) : <div />}
        </div>
      </div>
    </main>
  );
}
