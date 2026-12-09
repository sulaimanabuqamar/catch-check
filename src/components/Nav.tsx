"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", en: "Check", ar: "فحص" },
  { href: "/trip", en: "Trip", ar: "الرحلة" },
  { href: "/report", en: "Report", ar: "التقرير" },
  { href: "/rules", en: "Rules", ar: "القوانين" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="sticky bottom-0 z-10 grid grid-cols-4 border-t bg-white text-center text-sm">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`py-2 ${path === l.href ? "font-semibold text-sky-800" : "text-neutral-600"}`}
        >
          {l.en}
          <span className="block text-xs" lang="ar" dir="rtl">
            {l.ar}
          </span>
        </Link>
      ))}
    </nav>
  );
}
