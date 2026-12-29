import { saveStatus } from "@/lib/whatsapp";
import { isFromMeta, statusUpdates } from "@/lib/whatsapp-message";

// Meta calls this when a WhatsApp message was sent, delivered, read or failed.

/** Once, when the address is saved on Meta's page. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const word = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!word || query.get("hub.mode") !== "subscribe" || query.get("hub.verify_token") !== word) return new Response("Not allowed", { status: 403 });
  return new Response(query.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
}

export async function POST(request: Request) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  const body = await request.text();
  if (!secret || !isFromMeta(body, request.headers.get("x-hub-signature-256"), secret)) return new Response("Not allowed", { status: 401 });
  let content: unknown;
  try {
    content = JSON.parse(body);
  } catch {
    return new Response("Not understood", { status: 400 });
  }
  const saved = await Promise.all(statusUpdates(content).map(saveStatus));
  // Any answer but 200 makes Meta try again later.
  return new Response(null, { status: saved.every(Boolean) ? 200 : 503 });
}
