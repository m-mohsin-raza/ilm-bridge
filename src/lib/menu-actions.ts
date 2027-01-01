"use server";

import { cookies } from "next/headers";
import { MENU_COOKIE } from "./menu-language";

/** Only changes the words of the menu in this browser, so it needs no login check. */
export async function setMenuLanguage(language: unknown) {
  (await cookies()).set(MENU_COOKIE, language === "ur" ? "ur" : "en", {
    path: "/", maxAge: 365 * 24 * 60 * 60, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
  });
}
