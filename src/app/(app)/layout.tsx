import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVars } from "@/lib/fonts";
import AppShell from "@/components/AppShell";
import { THEME_SCRIPT } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: "Catch Check",
  description:
    "Check if you can keep your fish under Abu Dhabi's recreational fishing rules.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Catch Check", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" className={fontVars} suppressHydrationWarning>
      <head>
        {/* Appearance and the colour of the phone's top bar, before the first paint (no flash of the other mode) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
