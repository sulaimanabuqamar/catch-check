"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { applyTheme, getLang, setConsent, setLang } from "@/lib/store";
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
import { runPending } from "@/lib/pending";
import { CheckCircle, PrimaryButton, Row, Section } from "./ios";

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
  // photos taken with no signal: check them when the phone is online (now, when signal returns, every minute)
  useEffect(() => {
    const go = () => {
      if (getUid()) runPending().catch(() => {});
    };
    go();
    window.addEventListener("online", go);
    const id = setInterval(go, 60_000);
    return () => {
      window.removeEventListener("online", go);
      clearInterval(id);
    };
  }, []);

  // Appearance from Settings, also after it changes in another tab
  useEffect(() => {
    applyTheme();
    const on = (e: StorageEvent) => e.key === "cc.theme" && applyTheme();
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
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

  // task screens (a check in progress) hide the tab bar, as a pushed task view does on iOS
  const tabs = Boolean(getUid()) && !path.startsWith("/check") && !path.startsWith("/batch");
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className={`px-4 ${tabs ? "pb-[calc(env(safe-area-inset-bottom)+116px)]" : "pb-[calc(env(safe-area-inset-bottom)+28px)]"}`}>{children}</main>
      {tabs && <Nav />}
    </div>
  );
}

function PickLanguage() {
  useEffect(() => setScreen("language"), []);
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 pb-16 pt-[env(safe-area-inset-top)]">
      <h1 className="px-4 text-large font-bold">Catch Check</h1>
      <p className="px-4 pt-1 text-title3 text-label2" lang="ar">
        فحص الصيد
      </p>
      <Section>
        <Row onClick={() => setLang("en")} chevron>
          English
        </Row>
        <Row onClick={() => setLang("ar")} chevron>
          <span lang="ar">العربية</span>
        </Row>
      </Section>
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

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+56px)]" noValidate>
      <h1 className="px-4 text-large font-bold">{t.signupTitle}</h1>
      <p className="px-4 pt-2 text-body text-label2">{t.signupLead}</p>
      <Section>
        <div className="ios-row relative flex min-h-11 items-center px-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            maxLength={80}
            aria-label={t.yourName}
            placeholder={t.yourName}
            className="h-11 w-full bg-transparent text-body outline-none placeholder:text-label3"
          />
        </div>
        <div className="ios-row relative flex min-h-11 items-center px-4">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            dir="ltr"
            maxLength={254}
            aria-label={t.yourEmail}
            placeholder={t.yourEmail}
            className="h-11 w-full bg-transparent text-body outline-none placeholder:text-label3 rtl:text-end"
          />
        </div>
      </Section>
      <Section>
        <label className="ios-row relative flex items-start gap-1 py-1 pe-4 ps-1">
          <CheckCircle checked={agree} onChange={setAgree} />
          <span className="py-[11px] text-subhead text-label">
            {t.signupConsent}{" "}
            <Link href="/settings/rules" className="text-accent">
              {t.rulesPrivacy}
            </Link>
          </span>
        </label>
      </Section>
      {err && (
        <p role="alert" className="px-4 pt-3 text-footnote text-release">
          {err}
        </p>
      )}
      <div className="mt-auto pt-10">
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? t.signingUp : t.start}
        </PrimaryButton>
      </div>
    </form>
  );
}
