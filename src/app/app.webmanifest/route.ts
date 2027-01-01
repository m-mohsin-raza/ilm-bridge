import { APP_ICONS } from "@/lib/app-icons";

/** The home screen app of the school and teachers. /login sends everyone who is logged in to their own portal. */
export function GET() {
  return Response.json(
    { id: "/login", name: "ilm-Bridge", short_name: "ilm-Bridge", description: "Classes, marks, attendance and messages to parents", start_url: "/login", scope: "/", display: "standalone", background_color: "#ffffff", theme_color: "#0c2d6f", icons: APP_ICONS },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
