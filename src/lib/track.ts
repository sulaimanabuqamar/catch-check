// One event system for the beta: every screen, action, error and answer becomes an event
// { user, device, session, time, screen, name, details }, sent in small batches to /api/track.
// Before sign-up only app_open, screen_view and the /try page's fish and size changes are sent (no personal data).
import { isDemo, notify } from "./store";

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "dev";
const SESSION_GAP = 30 * 60 * 1000;

type Ev = {
  ts: string;
  screen: string;
  name: string;
  details: Record<string, unknown>;
};
const queue: Ev[] = [];
const recent: { ts: string; screen: string; name: string; d?: string }[] = [];
let screen = "start";
let timer: ReturnType<typeof setTimeout> | null = null;
let sending = false;
let trackMs: number | null = null; // how long the last /api/track call took
let trackFails = 0;

function ls() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
const get = (k: string) => ls()?.getItem(k) ?? null;
const put = (k: string, v: string | null) => {
  try {
    if (v === null) ls()?.removeItem(k);
    else ls()?.setItem(k, v);
  } catch {}
};
const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2);

// --- identity
export const getUid = () => get("cc.uid");
export function setUid(uid: string | null) {
  put("cc.uid", uid);
  notify();
}
export function deviceId() {
  let d = get("cc.did");
  if (!d) {
    d = newId();
    put("cc.did", d);
  }
  return d;
}
export const isInternal = () => get("cc.internal") === "1";
/** "Share my photos for training" (Settings): null until the person answers. */
export const getTrainShare = (): boolean | null => {
  const v = get("cc.train");
  return v === null ? null : v === "1";
};
export function setTrainShare(on: boolean) {
  put("cc.train", on ? "1" : "0");
  notify();
}
export const markInternal = () => put("cc.internal", "1");

/** A session ends after 30 minutes without activity. */
export function sessionId() {
  const now = Date.now();
  let s: { id: string; last: number } | null = null;
  try {
    s = JSON.parse(get("cc.sess") ?? "null");
  } catch {}
  let fresh = false;
  if (!s || now - s.last > SESSION_GAP) {
    s = { id: newId(), last: now };
    fresh = true;
  }
  s.last = now;
  put("cc.sess", JSON.stringify(s));
  if (fresh) onNewSession?.();
  return s.id;
}
let onNewSession: (() => void) | null = null;
export function onSessionStart(fn: () => void) {
  onNewSession = fn;
}

/** Headers for server calls (estimate), so the server can log them against this user. */
export function idHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    "x-cc-did": deviceId(),
    "x-cc-sid": sessionId(),
    "x-cc-v": APP_VERSION,
  };
  const uid = getUid();
  if (uid) h["x-cc-uid"] = uid;
  if (isInternal()) h["x-cc-internal"] = "1";
  if (getTrainShare() === true && !isDemo()) h["x-cc-train"] = "1";
  h["x-cc-screen"] = screen;
  return h;
}

// --- events
export const currentScreen = () => screen;
export function setScreen(s: string) {
  if (s === screen) return;
  screen = s;
  track("screen_view");
}

const PRE_SIGNUP = new Set([
  "app_open",
  "screen_view",
  "session_start",
  "error",
  "api_call",
  "try_next",
  "try_size",
]);

export function track(name: string, details: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  if (!getUid() && !PRE_SIGNUP.has(name)) return;
  const ts = new Date().toISOString();
  sessionId(); // keeps the session alive
  const d = isDemo() ? { ...details, demo: true } : details;
  queue.push({ ts, screen, name, details: d });
  if (name !== "error" && name !== "heartbeat" && name !== "api_call") {
    const brief =
      typeof details.tab === "string"
        ? details.tab
        : typeof details.verdict === "string"
          ? details.verdict
          : undefined;
    recent.push({ ts, screen, name, ...(brief ? { d: brief } : {}) });
    if (recent.length > 10) recent.shift();
  }
  if (queue.length > 300) queue.splice(0, queue.length - 300);
  if (name === "error" || name === "feedback" || queue.length >= 15) flush();
  else if (!timer) timer = setTimeout(() => flush(), 5000);
}

export function flush(beacon = false) {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0 || (sending && !beacon)) return;
  const batch = queue.splice(0, 60);
  const body = JSON.stringify({
    uid: getUid(),
    did: deviceId(),
    sid: sessionId(),
    v: APP_VERSION,
    internal: isInternal(),
    events: batch,
  });
  if (beacon && navigator.sendBeacon) {
    if (
      !navigator.sendBeacon(
        "/api/track",
        new Blob([body], { type: "text/plain" }),
      )
    )
      queue.unshift(...batch);
    return;
  }
  sending = true;
  const t0 = performance.now();
  fetch("/api/track", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body,
    keepalive: true,
  })
    .then((r) => {
      trackMs = Math.round(performance.now() - t0);
      return r.ok ? r.json() : Promise.reject(new Error(String(r.status)));
    })
    .then((r: { reset?: boolean }) => {
      if (r.reset) setUid(null); // account no longer exists: show sign-up again
    })
    .catch(() => {
      trackFails++;
      queue.unshift(...batch); // try again later (offline)
    })
    .finally(() => {
      sending = false;
      if (queue.length > 0 && !timer) timer = setTimeout(() => flush(), 15000);
    });
}

// --- errors
function clean(s: string) {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/data:[^\s)]{20,}/g, "[data]")
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/g, "$1")
    .replace(/[A-Za-z0-9+/=]{80,}/g, "[blob]");
}
export function sanitizeStack(stack: string | undefined) {
  if (!stack) return null;
  return clean(stack)
    .split("\n")
    .slice(0, 15)
    .map((l) => l.slice(0, 200))
    .join("\n");
}

/** kind: "page" (uncaught), "promise", "render", "api", "ai" */
export function reportError(
  kind: string,
  err: unknown,
  extra: Record<string, unknown> = {},
) {
  const e =
    err instanceof Error
      ? err
      : new Error(
          typeof err === "string" ? err : JSON.stringify(err ?? "unknown"),
        );
  track("error", {
    kind,
    message: clean(e.message || String(err)).slice(0, 500),
    stack: sanitizeStack(e.stack),
    ...extra,
    appVersion: APP_VERSION,
    ua:
      typeof navigator !== "undefined"
        ? navigator.userAgent.slice(0, 300)
        : null,
    last: recent.slice(-10),
  });
}

export const recentActions = () => recent.slice();

/** Every 30 s while the app is on screen: keeps "online now" and session lengths accurate. */
export function heartbeat() {
  if (
    typeof document === "undefined" ||
    document.visibilityState !== "visible" ||
    !getUid()
  )
    return;
  track("heartbeat", { trackMs, trackFails, online: navigator.onLine });
  flush();
}

/** fetch() that records how long each API call took and whether it worked (per-endpoint stats in /admin). */
export async function apiCall(endpoint: string, init: RequestInit) {
  const t0 = performance.now();
  try {
    const r = await fetch(endpoint, init);
    track("api_call", {
      endpoint,
      ms: Math.round(performance.now() - t0),
      status: r.status,
      ok: r.ok,
    });
    return r;
  } catch (e) {
    track("api_call", {
      endpoint,
      ms: Math.round(performance.now() - t0),
      status: 0,
      ok: false,
      offline: !navigator.onLine,
    });
    throw e;
  }
}
