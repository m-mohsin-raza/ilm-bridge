"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { openSibling } from "@/lib/parent-actions";
import type { Lang, Sibling } from "@/lib/types";

/** Opens the page of a brother or sister, without asking for the digits again. */
export function SiblingList({ token, siblings, language }: { token: string; siblings: Sibling[]; language: Lang }) {
  const router = useRouter();
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isUrdu = language === "ur";
  const number = (value: number | null) => <bdi dir="ltr" className="font-sans font-semibold text-[#0c2d6f]">{value === null ? "—" : `${value}%`}</bdi>;
  async function open(id: string) {
    setOpening(id);
    setFailed(false);
    const path = await openSibling(token, id).catch(() => null);
    if (path) return router.push(path);
    setOpening(null);
    setFailed(true);
  }
  return (
    <>
      <ul className="mt-2 divide-y divide-[#e2e6ee]">
        {siblings.map((s) => (
          <li key={s.id}>
            <button type="button" disabled={opening !== null} onClick={() => open(s.id)} className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-start disabled:opacity-60">
              <span><bdi className="block font-sans text-[16px] font-medium leading-6 text-[#1448b0]">{s.name}</bdi><bdi className="block font-sans text-[14px] leading-6 text-[#586478]">{s.className}</bdi></span>
              <span className="text-[14px] text-[#586478]">{isUrdu ? "حاضری " : "Attendance "}{number(s.attendance)}{isUrdu ? "، نمبر " : ", marks "}{number(s.average)}</span>
            </button>
          </li>
        ))}
      </ul>
      {failed ? <p role="alert" className="text-[15px] text-[#b02a2d]">{isUrdu ? "صفحہ نہیں کھلا۔ دوبارہ کوشش کریں۔" : "The page did not open. Please try again."}</p> : null}
    </>
  );
}
