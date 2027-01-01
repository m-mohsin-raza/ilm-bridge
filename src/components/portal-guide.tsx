"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleHelp, GraduationCap, IdCard, LayoutDashboard, MessageSquareText, NotebookPen, ScanLine, School, UserPlus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { setMenuLanguage } from "@/lib/menu-actions";
import { menuText } from "@/lib/menu-language";
import type { Lang } from "@/lib/types";
import { IconTile } from "./icon-tile";
import type { Tone } from "./tones";
import { useSeen } from "./use-seen";

export type GuideFor = "school" | "class-teacher" | "subject-teacher";
type Step = { icon: LucideIcon; tone: Tone; href: string; en: [string, string]; ur: [string, string] };

const SCAN: Step = { icon: ScanLine, tone: "green", href: "/teacher/scan", en: ["Scan the register", "Take a photo, upload an Excel sheet or type. Check every row, then save."], ur: ["رجسٹر سکین کریں", "تصویر لیں، ایکسل شیٹ اپ لوڈ کریں یا خود لکھیں۔ ہر لائن دیکھ کر محفوظ کریں۔"] };
const MESSAGES: Step = { icon: MessageSquareText, tone: "amber", href: "/teacher/messages", en: ["Message the parents", "AI writes the message. Read it, correct it and approve it. Nothing is sent before that."], ur: ["والدین کو پیغام دیں", "پیغام AI لکھتا ہے۔ آپ پڑھیں، درست کریں اور منظور کریں۔ اس سے پہلے کچھ نہیں جاتا۔"] };
const HOMEWORK: Step = { icon: NotebookPen, tone: "blue", href: "/teacher/homework", en: ["Give homework", "Write it once. Parents see it, and you mark who did it."], ur: ["ہوم ورک دیں", "ایک بار لکھیں۔ والدین دیکھ لیں گے، اور آپ نشان لگائیں کہ کس نے کیا۔"] };
const REQUESTS: Step = { icon: UserPlus, tone: "amber", href: "/teacher/requests", en: ["Is a student missing?", "Send the school a request. Only the school adds students."], ur: ["کسی بچے کا نام نہیں ہے؟", "سکول کو درخواست بھیجیں۔ طلبہ صرف سکول شامل کرتا ہے۔"] };

const STEPS: Record<GuideFor, Step[]> = {
  school: [
    { icon: School, tone: "green", href: "/school", en: ["Add your classes", "Choose the subjects, teachers and timetable of each class."], ur: ["کلاسیں بنائیں", "ہر کلاس کے مضامین، ٹیچرز اور ٹائم ٹیبل چنیں۔"] },
    { icon: IdCard, tone: "amber", href: "/school/teachers", en: ["Add your staff", "Everyone gets a login, which you send on WhatsApp."], ur: ["عملہ شامل کریں", "ہر ایک کا لاگ اِن بنتا ہے، جو آپ واٹس ایپ پر بھیجتے ہیں۔"] },
    { icon: GraduationCap, tone: "navy", href: "/school/students", en: ["Add the students", "One by one, or the whole class from a file."], ur: ["طلبہ شامل کریں", "ایک ایک کر کے، یا پوری کلاس ایک فائل سے۔"] },
    { icon: LayoutDashboard, tone: "blue", href: "/school/overview", en: ["See the whole school", "The dashboard shows attendance, marks and who needs help."], ur: ["پورا سکول دیکھیں", "ڈیش بورڈ پر حاضری، نمبر اور کمزور طلبہ نظر آتے ہیں۔"] },
  ],
  "class-teacher": [SCAN, MESSAGES, HOMEWORK, REQUESTS],
  "subject-teacher": [SCAN, HOMEWORK, REQUESTS],
};

const WORDS = {
  en: { title: "Welcome to ilm-Bridge", text: "This is how you start. You can open this guide again from the menu.", done: "Start" },
  ur: { title: "ilm-Bridge میں خوش آمدید", text: "شروع ایسے کریں۔ یہ گائیڈ مینو سے دوبارہ کھل سکتی ہے۔", done: "شروع کریں" },
};

/** Opens by itself the first time a person uses a browser. After that, only from this button in the menu. */
export function PortalGuide({ person, kind, language }: { person: string; kind: GuideFor; language: Lang }) {
  const [seen, setSeen] = useSeen(`guide:${person}`);
  const [asked, setAsked] = useState(false);
  const [isPending, startTransition] = useTransition();
  const words = WORDS[language];
  const isUrdu = language === "ur";
  const close = () => { setAsked(false); setSeen(true); };

  return (
    <>
      <button type="button" onClick={() => setAsked(true)} className="flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#dbe6fb] hover:bg-white/10"><CircleHelp aria-hidden="true" className="size-[18px] shrink-0" />{menuText("How it works", language)}</button>
      <Dialog open={asked || !seen} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent showCloseButton={false} className="block max-h-[94svh] overflow-y-auto rounded-[16px] p-5 text-base sm:max-w-[560px] md:p-7">
          <div dir={isUrdu ? "rtl" : "ltr"} lang={language} className={isUrdu ? "font-urdu leading-[2.2]" : ""}>
            <DialogTitle className={`text-[22px] font-bold text-[#0c2d6f] ${isUrdu ? "font-urdu leading-[2.1]" : "leading-tight"}`}>{words.title}</DialogTitle>
            <DialogDescription className={`mt-1.5 ${isUrdu ? "leading-[2.2]" : ""}`}>{words.text}</DialogDescription>
            <ol className="mt-5 space-y-2">
              {STEPS[kind].map((step) => (
                <li key={step.href}>
                  <Link href={step.href} onClick={close} className="flex items-start gap-3.5 rounded-[12px] px-2 py-2 hover:bg-[#f7f9fd]">
                    <IconTile icon={step.icon} tone={step.tone} size="size-10" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-[#131f35]">{step[language][0]}</span>
                      <span className="block text-[15px] text-[#586478]">{step[language][1]}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex items-center justify-between gap-4">
              <Button type="button" onClick={close} className="h-[46px] rounded-[10px] px-7">{words.done}</Button>
              <button type="button" lang={isUrdu ? "en" : "ur"} disabled={isPending} onClick={() => startTransition(() => setMenuLanguage(isUrdu ? "en" : "ur"))} className={`min-h-[46px] px-2 text-[15px] font-medium text-[#1448b0] hover:underline disabled:opacity-60 ${isUrdu ? "font-sans" : "font-urdu"}`}>{isUrdu ? "English" : "اردو میں دیکھیں"}</button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
