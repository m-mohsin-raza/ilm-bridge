import type { Metadata } from "next";
// Local font files (no internet needed at build or dev time)
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
// Urdu Nastaliq font for parent messages; use the "font-urdu" class
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@fontsource/noto-nastaliq-urdu/700.css";
import "./globals.css";
import { InstallListener } from "@/components/install-app";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "ilm-Bridge",
  description: "AI updates for parents: attendance, marks and weak topics in Urdu and English.",
  manifest: "/app.webmanifest",
  appleWebApp: { title: "ilm-Bridge", capable: false }, // each manifest says how the app opens
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("h-full antialiased font-sans", GeistSans.variable, GeistMono.variable)}>
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <InstallListener />
        <Toaster theme="light" richColors position="top-center" />
      </body>
    </html>
  );
}
