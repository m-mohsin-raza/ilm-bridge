"use client";

import { useEffect, useState } from "react";
import { turnAlertsOff, turnAlertsOn } from "@/lib/parent-actions";
import type { Lang } from "@/lib/types";

const TEXT = {
  en: { title: "Alerts on this phone", off: "Get an alert when the teacher writes. It is free.", on: "Alerts are on.", turnOn: "Turn on alerts", wait: "Please wait. This can take half a minute.", turnOff: "Turn off", blocked: "Alerts are blocked in this browser. Allow notifications for this page in the browser settings.", failed: "It did not work. Please try again." },
  ur: { title: "اس فون پر اطلاع", off: "ٹیچر کا پیغام آئے تو فون پر مفت اطلاع ملے گی۔", on: "اطلاع آن ہے۔", turnOn: "اطلاع آن کریں", wait: "انتظار کریں، آدھا منٹ لگ سکتا ہے۔", turnOff: "بند کریں", blocked: "اس براؤزر میں اطلاع بند ہے۔ براؤزر کی سیٹنگز میں اس صفحے کو اجازت دیں۔", failed: "یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔" },
};

type State = "hidden" | "off" | "on" | "working" | "blocked" | "failed";

const LONGEST_WAIT_MS = 60_000; // the first time, the browser asks its alert service for an address

const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function currentPhone() {
  return (await navigator.serviceWorker.getRegistration("/p/"))?.pushManager.getSubscription();
}

/** One browser has one address for alerts, also for two children. So each link remembers if it is on. */
export function AlertSwitch({ token, alertKey, language }: { token: string; alertKey: string; language: Lang }) {
  const [state, setState] = useState<State>("hidden"); // stays hidden in a browser without alerts
  const text = TEXT[language];
  const saved = `alerts:${token}`;

  useEffect(() => {
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return;
    currentPhone()
      .then((phone) => setState(phone && Notification.permission === "granted" && localStorage.getItem(`alerts:${token}`) ? "on" : "off"))
      .catch(() => setState("off"));
  }, [token]);

  async function turnOn() {
    setState("working");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      await navigator.serviceWorker.register("/alerts.js", { scope: "/p/" });
      const registration = await navigator.serviceWorker.getRegistration("/p/");
      if (!registration) throw new Error("No registration");
      await ready(registration);
      const phone = await Promise.race([
        registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(alertKey) }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The alert service did not answer")), LONGEST_WAIT_MS)),
      ]);
      const { endpoint, keys } = phone.toJSON();
      if (!(await turnAlertsOn(token, { endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth }))) throw new Error("Not saved");
      localStorage.setItem(saved, "on");
      setState("on");
    } catch (error) {
      console.error(error);
      setState("failed");
    }
  }

  async function turnOff() {
    setState("working");
    try {
      const phone = await currentPhone();
      if (phone) await turnAlertsOff(token, phone.endpoint);
      localStorage.removeItem(saved);
      setState("off");
    } catch {
      setState("failed");
    }
  }

  if (state === "hidden") return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#e2e6ee] bg-white p-5">
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-[18px] font-bold">{text.title}</h2>
        <p role="status" className="text-[15px] text-[#586478]">{state === "on" ? text.on : state === "working" ? text.wait : state === "blocked" ? text.blocked : state === "failed" ? text.failed : text.off}</p>
      </div>
      {state === "on" ? (
        <button type="button" onClick={() => void turnOff()} className="min-h-[46px] text-[15px] font-medium text-[#1448b0]">{text.turnOff}</button>
      ) : (
        <button type="button" disabled={state === "working"} onClick={() => void turnOn()} className="min-h-[46px] rounded-[10px] bg-[#1957d2] px-5 text-[15px] font-medium text-white disabled:opacity-60">{text.turnOn}</button>
      )}
    </section>
  );
}

/** Alerts can be turned on only after the small script in public/alerts.js is running. */
function ready(registration: ServiceWorkerRegistration): Promise<void> {
  const worker = registration.active ?? registration.waiting ?? registration.installing;
  if (!worker || worker.state === "activated") return Promise.resolve();
  return new Promise((done) => worker.addEventListener("statechange", () => { if (worker.state === "activated") done(); }));
}
