import { redirect } from "next/navigation";

// src/proxy.ts sends visitors to /teacher or /login before this runs, except in sample mode.
export default function Home() {
  redirect("/teacher");
}
