import "server-only";
import { cookies } from "next/headers";
import { MENU_COOKIE } from "./menu-language";
import type { Lang } from "./types";

/** What this browser chose for the side menu. */
export async function menuLanguage(): Promise<Lang> {
  return (await cookies()).get(MENU_COOKIE)?.value === "ur" ? "ur" : "en";
}
