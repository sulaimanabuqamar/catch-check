import type { Metadata } from "next";
import "../globals.css";
import { fontVars } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "Admin — Catch Check",
  robots: { index: false, follow: false },
};

/** The admin pages sit outside the app: no sign-up, no tracking, no bottom bar. */
export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVars}>
      <body className="bg-white font-sans antialiased">{children}</body>
    </html>
  );
}
