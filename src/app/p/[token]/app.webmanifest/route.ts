import { APP_ICONS } from "@/lib/app-icons";

/**
 * The home screen icon of a parent opens their own link. It says nothing about the child, and holds only the link that was asked for.
 * minimal-ui: an iPhone then opens the page in Safari, where the 4 digits were already checked, and not in an empty app.
 */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{24}$/.test(token)) return new Response("Not found", { status: 404 });
  return Response.json(
    { id: `/p/${token}`, name: "ilm-Bridge", short_name: "ilm-Bridge", start_url: `/p/${token}`, scope: "/p/", display: "minimal-ui", background_color: "#f7f9fd", theme_color: "#0c2d6f", icons: APP_ICONS },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store" } },
  );
}
