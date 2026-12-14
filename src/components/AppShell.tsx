"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getLang, setConsent, setLang } from "@/lib/store";
import {
  APP_VERSION,
  apiCall,
  heartbeat,
  deviceId,
  flush,
  getUid,
  isInternal,
  markInternal,
  onSessionStart,
  reportError,
  sessionId,
  setScreen,
  setUid,
  track,
} from "@/lib/track";
import { useLang } from "./useLang";
import Nav from "./Nav";

const SCREENS: Record<string, string> = {
  "/": "home",
  "/fish": "fish",
  "/trips": "trips",
  "/settings": "settings",
  "/settings/rules": "rules",
  "/settings/feedback": "report_problem",
  "/check": "check",
  "/try": "try",
};

function env() {
  const c = (
    navigator as Navigator & {
      connection?: {
        effectiveType?: string;
        downlink?: number;
        saveData?: boolean;
      };
    }
  ).connection;
  return {
    net: c?.effectiveType ?? null,
    downlink: c?.downlink ?? null,
    saveData: c?.saveData ?? null,
    standalone:
      window.matchMedia?.("(display-mode: standalone)").matches ?? false,
    w: window.innerWidth,
    h: window.innerHeight,
    dpr: window.devicePixelRatio,
    touch: navigator.maxTouchPoints ?? 0,
    browserLang: navigator.language,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/** Starts the event system once per page load: internal flag, app_open, sessions, errors, flush on hide. */
function useTracker(path: string) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("t") === "internal") markInternal();
    onSessionStart(() => track("session_start", env()));
    const nav = performance.getEntriesByType?.("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    track("app_open", {
      path: url.pathname,
      ref: document.referrer ? new URL(document.referrer).host : null,
      loadMs: nav
        ? Math.round(nav.loadEventEnd || nav.domComplete || nav.duration)
        : null,
      internal: isInternal(),
      ...env(),
    });
    const onError = (e: ErrorEvent) =>
      reportError("page", e.error ?? e.message, {
        source: e.filename?.split("?")[0] ?? null,
        line: e.lineno,
      });
    const onReject = (e: PromiseRejectionEvent) =>
      reportError("promise", e.reason);
    const onHide = () => {
      if (document.visibilityState === "hidden") flush(true);
    };
    const onPageHide = () => flush(true);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    const tick = setInterval(() => flush(), 20000);
    const beat = setInterval(heartbeat, 30000);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      clearInterval(tick);
      clearInterval(beat);
    };
  }, []);

  // app screens are logged once signed up (before that the language and sign-up screens log themselves)
  const signedUp = Boolean(getUid());
  useEffect(() => {
    if (signedUp && path !== "/check")
      setScreen(SCREENS[path] ?? path.slice(0, 60));
  }, [path, signedUp]);
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { ready, lang } = useLang();
  useTracker(path);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // /try is a bare full-screen page for testers without a fish: no language pick, no sign-up, no bottom bar
  if (path === "/try") return <>{children}</>;
  if (!ready) return <div className="min-h-dvh" />;
  if (!getLang()) return <PickLanguage />;
  // the rules & privacy page can be read before signing up
  if (!getUid() && path !== "/settings/rules") return <SignUp />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pb-28 pt-5">{children}</main>
      {getUid() && <Nav />}
    </div>
  );
}

function PickLanguage() {
  useEffect(() => setScreen("language"), []);
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <p className="mb-6 text-center text-3xl font-bold text-ink">
        Catch Check
      </p>
      <button
        onClick={() => setLang("en")}
        className="h-16 rounded-2xl bg-ink text-xl font-medium text-white"
      >
        English
      </button>
      <button
        onClick={() => setLang("ar")}
        lang="ar"
        className="h-16 rounded-2xl bg-ink text-xl font-medium text-white"
      >
        العربية
      </button>
    </div>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function SignUp() {
  const { t, lang } = useLang();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setScreen("signup"), []);

  const nameOk = name.trim().length >= 2;
  const emailOk = EMAIL.test(email.trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameOk) return setErr(t.nameNeeded);
    if (!emailOk) return setErr(t.emailNeeded);
    if (!agree) return setErr(t.consentNeeded);
    setBusy(true);
    setErr(null);
    try {
      const nav = navigator as Navigator & {
        userAgentData?: {
          getHighEntropyValues?: (
            h: string[],
          ) => Promise<{ platformVersion?: string }>;
        };
      };
      const hi = await nav.userAgentData
        ?.getHighEntropyValues?.(["platformVersion"])
        .catch(() => undefined);
      const res = await apiCall("/api/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          consent: true,
          consentText: t.signupConsent,
          lang,
          deviceId: deviceId(),
          sessionId: sessionId(),
          internal: isInternal(),
          appVersion: APP_VERSION,
          hints: {
            platformVersion: hi?.platformVersion,
            touch: navigator.maxTouchPoints ?? 0,
          },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.uid) {
        setErr(
          d.reason === "email"
            ? t.emailNeeded
            : d.reason === "name"
              ? t.nameNeeded
              : t.signupFailed,
        );
        if (!res.ok)
          reportError(
            "api",
            new Error(`signup ${res.status} ${d.reason ?? ""}`),
            { endpoint: "/api/signup" },
          );
        return;
      }
      setConsent(true); // trips are saved on this phone
      setUid(d.uid);
    } catch (e2) {
      setErr(t.signupFailed);
      reportError("api", e2, { endpoint: "/api/signup" });
    } finally {
      setBusy(false);
    }
  }

  const field =
    "h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-lg outline-none focus:border-sea";
  return (
    <form
      onSubmit={submit}
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 py-8"
      noValidate
    >
      <h1 className="text-3xl font-bold">{t.signupTitle}</h1>
      <p className="text-ink-soft">{t.signupLead}</p>
      <label className="block">
        <span className="mb-1 block font-medium">{t.yourName}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={80}
          className={field}
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">{t.yourEmail}</span>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          maxLength={254}
          className={field}
        />
      </label>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
          className="mt-1 h-6 w-6 shrink-0 accent-sea"
        />
        <span className="leading-relaxed text-ink-soft">
          {t.signupConsent}{" "}
          <Link
            href="/settings/rules"
            className="font-medium text-sea underline"
          >
            {t.rulesPrivacy}
          </Link>
        </span>
      </label>
      {err && (
        <p role="alert" className="font-medium text-release">
          {err}
        </p>
      )}
      <button
        disabled={busy}
        className="h-14 rounded-2xl bg-sea text-lg font-bold text-white disabled:opacity-50"
      >
        {busy ? t.signingUp : t.start}
      </button>
    </form>
  );
}
