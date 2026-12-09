"use client";

import { useEffect } from "react";
import { getConsent, getLang, setConsent, setLang } from "@/lib/store";
import { useLang } from "./useLang";
import Nav from "./Nav";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, lang } = useLang();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  if (!ready) return <div className="min-h-dvh" />;
  if (!getLang()) return <PickLanguage />;
  if (getConsent() === null) return <AskConsent />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pb-28 pt-5">{children}</main>
      <Nav />
    </div>
  );
}

function PickLanguage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <p className="mb-6 text-center text-3xl font-bold text-ink">Catch Check</p>
      <button onClick={() => setLang("en")} className="h-16 rounded-2xl bg-ink text-xl font-medium text-white">
        English
      </button>
      <button onClick={() => setLang("ar")} lang="ar" className="h-16 rounded-2xl bg-ink text-xl font-medium text-white">
        العربية
      </button>
    </div>
  );
}

function AskConsent() {
  const { t } = useLang();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-6">
      <h1 className="text-3xl font-bold">{t.consentTitle}</h1>
      <p className="text-lg leading-relaxed text-ink-soft">{t.consentBody}</p>
      <button onClick={() => setConsent(true)} className="h-14 rounded-2xl bg-sea text-lg font-medium text-white">
        {t.agree}
      </button>
      <button onClick={() => setConsent(false)} className="h-14 rounded-2xl border-2 border-line text-lg font-medium">
        {t.notNow}
      </button>
    </div>
  );
}
