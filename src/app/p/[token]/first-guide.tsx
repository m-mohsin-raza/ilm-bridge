"use client";

import { BellRing, CalendarOff, MessageSquareText } from "lucide-react";
import { IconTile } from "@/components/icon-tile";
import { useSeen } from "@/components/use-seen";
import type { Lang } from "@/lib/types";

const TEXT = {
  en: { title: "How this page works", messages: "Read the teacher's message or listen to it, then press a button to answer.", leave: "Is your child ill? Ask for leave here.", keep: "Keep the link. New messages and marks appear on this same page.", done: "I understand, close", again: "How does this page work?" },
  ur: { title: "یہ صفحہ کیسے چلتا ہے", messages: "ٹیچر کا پیغام پڑھیں یا سنیں، پھر بٹن دبا کر جواب دیں۔", leave: "بچہ بیمار ہے؟ چھٹی کی درخواست یہیں سے بھیجیں۔", keep: "یہ لنک سنبھال کر رکھیں۔ نئے پیغام اور نمبر اسی صفحے پر آئیں گے۔", done: "ٹھیک ہے، بند کریں", again: "یہ صفحہ کیسے چلتا ہے؟" },
};

/** On top of the page until the parent closes it. It never covers the message. */
export function FirstGuide({ token, language }: { token: string; language: Lang }) {
  const [seen, setSeen] = useSeen(`guide:${token}`);
  if (seen) return null;
  const text = TEXT[language];
  return (
    <section aria-label={text.title} className="mt-4 rounded-[18px] bg-[#e6efff] p-5">
      <h2 className="text-[18px] font-bold">{text.title}</h2>
      <ul className="mt-3 grid gap-3 text-[15px] md:grid-cols-3">
        <li className="flex items-start gap-3"><IconTile icon={MessageSquareText} tone="navy" /><span>{text.messages}</span></li>
        <li className="flex items-start gap-3"><IconTile icon={CalendarOff} tone="green" /><span>{text.leave}</span></li>
        <li className="flex items-start gap-3"><IconTile icon={BellRing} tone="amber" /><span>{text.keep}</span></li>
      </ul>
      <button type="button" onClick={() => setSeen(true)} className="mt-3 min-h-[44px] rounded-[10px] bg-[#1957d2] px-5 text-[15px] font-medium text-white">{text.done}</button>
    </section>
  );
}

/** At the end of the page, to open the guide again. */
export function GuideAgain({ token, language }: { token: string; language: Lang }) {
  const [seen, setSeen] = useSeen(`guide:${token}`);
  if (!seen) return null;
  return <p className="mt-5 text-center"><button type="button" onClick={() => { setSeen(false); window.scrollTo({ top: 0 }); }} className="min-h-[44px] text-[15px] font-medium text-[#1448b0]">{TEXT[language].again}</button></p>;
}
