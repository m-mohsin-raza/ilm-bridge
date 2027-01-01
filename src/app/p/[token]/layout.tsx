import type { Metadata } from "next";

export async function generateMetadata({ params }: LayoutProps<"/p/[token]">): Promise<Metadata> {
  const { token } = await params;
  return { manifest: `/p/${token}/app.webmanifest` };
}

export default function ParentLayout({ children }: LayoutProps<"/p/[token]">) {
  return children;
}
