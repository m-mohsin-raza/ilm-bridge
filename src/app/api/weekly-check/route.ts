import { timingSafeEqual } from "node:crypto";
import { sampleMode } from "@/lib/sample-mode";
import { checkAllClasses } from "@/lib/weekly-check";

// Vercel calls this every Saturday (vercel.json) and sends CRON_SECRET. Nobody else may start it.

export const maxDuration = 300; // seconds
const STOP_AFTER_MS = 180_000; // so the last class can still finish

function isTimer(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const right = Buffer.from(`Bearer ${secret}`);
  return sent.length === right.length && timingSafeEqual(sent, right);
}

export async function GET(request: Request) {
  if (!isTimer(request)) return new Response("Not allowed", { status: 401 });
  if (sampleMode) return Response.json({ classes: 0, students: 0, failed: 0 });
  return Response.json(await checkAllClasses(Date.now() + STOP_AFTER_MS));
}
