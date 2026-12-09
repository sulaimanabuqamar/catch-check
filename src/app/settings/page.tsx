"use client";

import Link from "next/link";
import { getConsent, isDemo, setConsent, setDemo, setLang, clearData } from "@/lib/store";
import { useLang } from "@/components/useLang";
import { ChevronIcon } from "@/components/icons";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-sea" : "bg-line"}`}
    >
      <span className="absolute top-1 h-6 w-6 rounded-full bg-white transition-all" style={{ insetInlineStart: on ? 28 : 4 }} />
    </button>
  );
}

export default function SettingsPage() {
  const { t, lang } = useLang();
  const row = "flex min-h-16 items-center justify-between gap-4 px-5 py-3";
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.settings}</h1>

      <section className="rounded-3xl bg-white p-5">
        <p className="mb-3 font-medium">{t.language}</p>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-foam p-1">
          {(["en", "ar"] as const).map((l) => (
            <button
              key={l}
              lang={l}
              onClick={() => setLang(l)}
              className={`h-12 rounded-xl text-lg font-medium ${lang === l ? "bg-ink text-white" : ""}`}
            >
              {l === "en" ? "English" : "العربية"}
            </button>
          ))}
        </div>
      </section>

      <section className="divide-y divide-line rounded-3xl bg-white">
        <div className={row}>
          <div>
            <p className="font-medium">{t.demoMode}</p>
            <p className="text-sm text-ink-soft">{t.demoHint}</p>
          </div>
          <Toggle on={isDemo()} onChange={setDemo} label={t.demoMode} />
        </div>
        <div className={row}>
          <p className="font-medium">{t.saveTrips}</p>
          <Toggle on={getConsent() === true} onChange={setConsent} label={t.saveTrips} />
        </div>
        <Link href="/settings/rules" className={row}>
          <span className="font-medium">{t.rulesPrivacy}</span>
          <ChevronIcon />
        </Link>
      </section>

      <button
        onClick={() => {
          if (window.confirm(t.confirmClear)) clearData();
        }}
        className="h-14 w-full rounded-2xl border-2 border-release/40 font-medium text-release"
      >
        {t.clearData}
      </button>
    </div>
  );
}
