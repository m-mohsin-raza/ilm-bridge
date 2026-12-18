import type { Metadata } from "next";
// Local font files (no internet needed at build or dev time)
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
// Urdu Nastaliq font for parent messages; use the "font-urdu" class
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@fontsource/noto-nastaliq-urdu/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "ilm-Bridge",
  description: "AI updates for parents: attendance, marks and weak topics in Urdu and English.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
