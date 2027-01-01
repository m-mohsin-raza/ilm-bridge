"use client";

import { useState, useSyncExternalStore } from "react";
import { Smartphone } from "lucide-react";
import { menuText } from "@/lib/menu-language";
import type { Lang } from "@/lib/types";

// Chrome and Edge tell the page once, soon after it opens, that it can be installed. So the root layout listens from the start.
type InstallEvent = Event & { prompt: () => Promise<unknown> };
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); offer = event as InstallEvent; changed(); });
  window.addEventListener("appinstalled", () => { offer = null; changed(); });
}

/** Loads the listener above on every page. */
export function InstallListener() {
  return null;
}

type Way = "none" | "button" | "iphone" | "android";

function way(): Way {
  if (window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui)").matches || ("standalone" in navigator && navigator.standalone)) return "none"; // opened from the home screen
  if (offer) return "button";
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return "iphone";
  return /Android/.test(navigator.userAgent) ? "android" : "none";
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const HOW = {
  en: { iphone: "In Safari, tap Share, then Add to Home Screen.", android: "Open the menu of the browser (three dots), then tap Add to Home screen." },
  ur: { iphone: "Safari میں Share دبائیں، پھر Add to Home Screen دبائیں۔", android: "براؤزر کا مینو (تین نقطے) کھولیں، پھر Add to Home screen دبائیں۔" },
};

function useInstall() {
  const how = useSyncExternalStore(subscribe, way, () => "none" as Way);
  const [showHow, setShowHow] = useState(false);
  async function start() {
    if (how !== "button" || !offer) return setShowHow(true);
    const event = offer;
    offer = null; // the browser lets us ask only once
    await event.prompt();
    changed();
  }
  return { how, showHow: showHow && (how === "iphone" || how === "android") ? how : null, start };
}

/** In the side menu. Hidden where it cannot work, and once the app is on the home screen. */
export function InstallInMenu({ language }: { language: Lang }) {
  const { how, showHow, start } = useInstall();
  if (how === "none") return null;
  return (
    <>
      <button type="button" onClick={() => void start()} className="flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#dbe6fb] hover:bg-white/10"><Smartphone aria-hidden="true" className="size-[18px] shrink-0" />{menuText("Add to home screen", language)}</button>
      {showHow ? <p role="status" className="px-3 pb-2 text-sm text-white">{HOW[language][showHow]}</p> : null}
    </>
  );
}

const PARENT = {
  en: { title: "Keep this page on your phone", text: "Then you can open it without looking for the message.", button: "Add to home screen" },
  ur: { title: "یہ صفحہ فون پر رکھیں", text: "پھر پیغام ڈھونڈے بغیر یہ صفحہ کھل جائے گا۔", button: "ہوم سکرین پر لگائیں" },
};

export function InstallForParent({ language }: { language: Lang }) {
  const { how, showHow, start } = useInstall();
  if (how === "none") return null;
  const text = PARENT[language];
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#e2e6ee] bg-white p-5">
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-[18px] font-bold">{text.title}</h2>
        <p role="status" className="text-[15px] text-[#586478]">{showHow ? HOW[language][showHow] : text.text}</p>
      </div>
      {showHow ? null : <button type="button" onClick={() => void start()} className="min-h-[46px] rounded-[10px] bg-[#1957d2] px-5 text-[15px] font-medium text-white">{text.button}</button>}
    </section>
  );
}
