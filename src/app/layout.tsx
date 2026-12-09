import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import RegisterSW from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "Catch Check — Abu Dhabi fishing rules",
  description:
    "Photograph your fish next to a ruler and see whether you may keep it under Abu Dhabi's recreational fishing rules, with the source of every rule.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#075985" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-neutral-50 text-neutral-900">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-white shadow-sm">
          <header className="flex items-baseline justify-between bg-sky-800 px-4 py-3 text-white">
            <h1 className="text-lg font-bold">Catch Check</h1>
            <span lang="ar" dir="rtl" className="text-sm opacity-90">
              فحص الصيد
            </span>
          </header>
          <main className="flex-1 px-4 py-4">{children}</main>
          <Nav />
        </div>
        <RegisterSW />
      </body>
    </html>
  );
}
