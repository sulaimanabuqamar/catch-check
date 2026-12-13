// Part 2 metrics for /admin: activity, retention, sessions, funnel, feature use, AI cost, technical.
// Everything is computed from app_events / app_sessions / app_users. Server-only.
import { type Sql, ensureSchema } from "./db";

// Claude Sonnet 5.5 list price (platform.claude.com/docs/en/about-claude/pricing, read 2026-12-13):
// $2 per million input tokens, $10 per million output tokens. AED is pegged at 3.6725 per USD.
const USD_IN = 2 / 1e6;
const USD_OUT = 10 / 1e6;
export const AED_PER_USD = 3.6725;

type Ev = {
  id: string;
  user_id: string | null;
  device_id: string | null;
  session_id: string | null;
  ts: string;
  screen: string | null;
  name: string;
  details: Record<string, unknown> | null;
  app_version: string | null;
};
type U = {
  id: string;
  name: string;
  created_at: string;
  last_active: string | null;
  internal: boolean;
};
type S = {
  id: string;
  user_id: string | null;
  started_at: string;
  last_seen: string;
  app_version: string | null;
};

const DAY = 86400000;
const uaeDay = (ts: string | number | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(
    new Date(ts),
  ); // YYYY-MM-DD
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const avg = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
function pct(xs: number[], p: number) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
const count = <T>(xs: T[], key: (x: T) => string | null | undefined) => {
  const m = new Map<string, number>();
  for (const x of xs) {
    const k = key(x);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

export async function insights(sql: Sql, team: boolean) {
  await ensureSchema(sql);
  const users = (await sql`
    SELECT id, name, created_at, last_active, internal FROM app_users WHERE ${team} OR NOT internal`) as U[];
  const events = (await sql`
    SELECT id::text, user_id, device_id, session_id, ts, screen, name, details, app_version
    FROM app_events WHERE ${team} OR NOT internal ORDER BY ts, id LIMIT 200000`) as Ev[];
  const sessions = (await sql`
    SELECT id, user_id, started_at, last_seen, app_version FROM app_sessions
    WHERE (${team} OR NOT internal) ORDER BY started_at DESC`) as S[];
  const online = (await sql`
    SELECT DISTINCT u.id, u.name FROM app_events e JOIN app_users u ON u.id = e.user_id
    WHERE e.ts > now() - interval '75 seconds' AND (${team} OR NOT e.internal)`) as {
    id: string;
    name: string;
  }[];

  const name = new Map(users.map((u) => [u.id, u.name]));
  const known = new Set(users.map((u) => u.id));
  const ev = events.filter((e) => !e.user_id || known.has(e.user_id) || team);
  const real = ev.filter((e) => e.name !== "heartbeat");
  const named = (n: string) => real.filter((e) => e.name === n);
  const d = (e: Ev) => (e.details ?? {}) as Record<string, unknown>;
  const today = uaeDay(Date.now());

  // ---------- activity
  const activeDays = new Map<string, Set<string>>(); // user -> days
  for (const e of ev) {
    if (!e.user_id) continue;
    const s = activeDays.get(e.user_id) ?? new Set<string>();
    s.add(uaeDay(e.ts));
    activeDays.set(e.user_id, s);
  }
  const days: {
    day: string;
    active: number;
    new: number;
    sessions: number;
    checks: number;
  }[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = addDays(today, -i);
    days.push({
      day,
      active: [...activeDays.values()].filter((s) => s.has(day)).length,
      new: users.filter((u) => uaeDay(u.created_at) === day).length,
      sessions: sessions.filter(
        (s) => s.user_id && uaeDay(s.started_at) === day,
      ).length,
      checks: named("verdict").filter((e) => uaeDay(e.ts) === day && !d(e).demo)
        .length,
    });
  }
  const weekAgo = addDays(today, -6);
  const wau = [...activeDays.values()].filter((s) =>
    [...s].some((x) => x >= weekAgo),
  ).length;
  const returning = [...activeDays.entries()].filter(
    ([, s]) => s.size >= 2,
  ).length;
  const retention = (n: number) => {
    const eligible = users.filter(
      (u) => uaeDay(u.created_at) <= addDays(today, -n),
    );
    const kept = eligible.filter((u) =>
      activeDays.get(u.id)?.has(addDays(uaeDay(u.created_at), n)),
    );
    return { eligible: eligible.length, kept: kept.length };
  };
  const inactive = users
    .filter((u) => u.last_active)
    .map((u) => ({
      id: u.id,
      name: u.name,
      days: Math.floor((Date.now() - Date.parse(u.last_active!)) / DAY),
      last: u.last_active,
    }))
    .filter((x) => x.days >= 1)
    .sort((a, b) => b.days - a.days);

  // ---------- sessions
  const bySession = new Map<string, Ev[]>();
  for (const e of ev) {
    if (!e.session_id) continue;
    const l = bySession.get(e.session_id) ?? [];
    l.push(e);
    bySession.set(e.session_id, l);
  }
  const lens = sessions
    .filter((s) => s.user_id)
    .map((s) => (Date.parse(s.last_seen) - Date.parse(s.started_at)) / 1000);
  const screenTime = new Map<string, number>();
  const firstCheckSec: number[] = [];
  const sessionRows = sessions
    .filter((s) => s.user_id)
    .slice(0, 40)
    .map((s) => {
      const list = bySession.get(s.id) ?? [];
      const path: string[] = [];
      for (const e of list)
        if (
          e.name === "screen_view" &&
          e.screen &&
          path[path.length - 1] !== e.screen
        )
          path.push(e.screen);
      const checks = list.filter((e) => e.name === "verdict").length;
      return {
        id: s.id,
        user: s.user_id
          ? (name.get(s.user_id) ?? "deleted user")
          : "before sign-up",
        userId: s.user_id,
        start: s.started_at,
        end: s.last_seen,
        seconds: (Date.parse(s.last_seen) - Date.parse(s.started_at)) / 1000,
        path,
        checks,
        version: s.app_version,
      };
    });
  for (const list of bySession.values()) {
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.name !== "screen_view" || !e.screen) continue;
      let end: string | null = null;
      for (let j = i + 1; j < list.length; j++) {
        end = list[j].ts;
        if (list[j].name === "screen_view") break;
      }
      if (end)
        screenTime.set(
          e.screen,
          (screenTime.get(e.screen) ?? 0) +
            (Date.parse(end) - Date.parse(e.ts)) / 1000,
        );
    }
    const first = list.find((e) => e.name === "verdict");
    if (first)
      firstCheckSec.push(
        (Date.parse(first.ts) - Date.parse(list[0].ts)) / 1000,
      );
  }
  const signupToCheck: number[] = [];
  for (const u of users) {
    const v = named("verdict").find((e) => e.user_id === u.id);
    if (v)
      signupToCheck.push((Date.parse(v.ts) - Date.parse(u.created_at)) / 1000);
  }

  // ---------- funnel (people, not clicks)
  const usersWith = (n: string, f?: (e: Ev) => boolean) =>
    new Set(
      named(n)
        .filter((e) => e.user_id && (!f || f(e)))
        .map((e) => e.user_id!),
    ).size;
  const openedDevices = new Set(
    named("app_open")
      .map((e) => e.device_id)
      .filter(Boolean),
  );
  const funnel = [
    { step: "Opened the app (devices)", n: openedDevices.size },
    { step: "Signed up", n: users.length },
    { step: "Took a photo", n: usersWith("photo_taken") },
    {
      step: "Got an AI estimate",
      n: usersWith("ai_result", (e) => d(e).ok === true),
    },
    { step: "Got a verdict", n: usersWith("verdict") },
    {
      step: "Added a fish to the trip",
      n: usersWith("kept_choice", (e) => d(e).kept === true),
    },
  ];
  const sessionHas = (sid: string | null, n: string, after: string) =>
    Boolean(
      sid &&
      (bySession.get(sid) ?? []).some((e) => e.name === n && e.ts >= after),
    );
  const signupDevices = new Set(
    real.filter((e) => e.user_id).map((e) => e.device_id),
  );
  const abandoned = [
    {
      what: "Opened the app, never signed up (devices)",
      n: [...openedDevices].filter((dv) => !signupDevices.has(dv)).length,
    },
    {
      what: "Saw the sign-up form, did not finish (devices)",
      n: new Set(
        real
          .filter(
            (e) =>
              e.name === "screen_view" &&
              e.screen === "signup" &&
              !signupDevices.has(e.device_id),
          )
          .map((e) => e.device_id),
      ).size,
    },
    {
      what: "Opened the camera, took no photo",
      n: named("camera_open").filter(
        (e) => !sessionHas(e.session_id, "photo_taken", e.ts),
      ).length,
    },
    {
      what: "Took a photo, got no verdict",
      n: named("photo_taken").filter(
        (e) => !sessionHas(e.session_id, "verdict", e.ts),
      ).length,
    },
    {
      what: "Chose to type the length, got no verdict",
      n: named("type_length_start").filter(
        (e) => !sessionHas(e.session_id, "verdict", e.ts),
      ).length,
    },
    {
      what: "Was asked for feedback, left without sending or skipping",
      n: real.filter(
        (e) =>
          e.name === "screen_view" &&
          e.screen === "check:feedback" &&
          !sessionHas(e.session_id, "feedback", e.ts) &&
          !sessionHas(e.session_id, "feedback_skipped", e.ts),
      ).length,
    },
    {
      what: "Opened Report a problem, sent nothing",
      n: named("report_problem_open").filter(
        (e) => !sessionHas(e.session_id, "feedback", e.ts),
      ).length,
    },
  ];

  // ---------- feature use
  const tabs = count(named("tab_click"), (e) => String(d(e).tab ?? ""));
  tabs.push(["camera button", named("camera_open").length]);
  tabs.sort((a, b) => b[1] - a[1]);
  const IGNORE = new Set([
    "screen_view",
    "heartbeat",
    "api_call",
    "app_open",
    "session_start",
    "error",
    "ai_request",
    "ai_result",
    "signup",
  ]);
  const actions = count(
    real.filter((e) => !IGNORE.has(e.name)),
    (e) => e.name,
  );
  const screens = count(named("screen_view"), (e) => e.screen);
  const perUser = users.map((u) => {
    const mine = real.filter((e) => e.user_id === u.id);
    const c = (n: string) => mine.filter((e) => e.name === n).length;
    return {
      id: u.id,
      name: u.name,
      photos: c("photo_taken"),
      checks: c("verdict"),
      kept: mine.filter((e) => e.name === "kept_choice" && d(e).kept === true)
        .length,
      searches: c("fish_search"),
      tabs: c("tab_click"),
      fishOpened: c("fish_open"),
      reports: c("report_copy"),
      feedback: c("feedback"),
      settings: c("setting_change") + c("consent_change"),
    };
  });
  const searches = count(named("fish_search"), (e) =>
    String(d(e).q ?? "").toLowerCase(),
  );
  const noResult = count(
    named("fish_search").filter((e) => Number(d(e).results) === 0),
    (e) => String(d(e).q ?? "").toLowerCase(),
  );

  // ---------- AI
  const ai = named("ai_request");
  const aiOk = ai.filter((e) => d(e).ok === true);
  const aiMs = ai
    .map((e) => num(d(e).ms))
    .filter((x): x is number => x !== null);
  const tokIn = ai.reduce((a, e) => a + (num(d(e).inputTokens) ?? 0), 0);
  const tokOut = ai.reduce((a, e) => a + (num(d(e).outputTokens) ?? 0), 0);
  const costAed = (i: number, o: number) =>
    (i * USD_IN + o * USD_OUT) * AED_PER_USD;
  const aiPerUser = count(ai, (e) => e.user_id).map(([id, n]) => {
    const mine = ai.filter((e) => e.user_id === id);
    const i = mine.reduce((a, e) => a + (num(d(e).inputTokens) ?? 0), 0);
    const o = mine.reduce((a, e) => a + (num(d(e).outputTokens) ?? 0), 0);
    return {
      id,
      name: name.get(id) ?? "deleted user",
      requests: n,
      aed: costAed(i, o),
    };
  });
  const withAiLength = named("verdict").filter(
    (e) => num(d(e).aiLength) !== null && num(d(e).lengthCm) !== null,
  );
  const edited = withAiLength.filter((e) => d(e).lengthEdited === true);
  const aiVsFinal = edited.map((e) => ({
    ts: e.ts,
    user: e.user_id ? (name.get(e.user_id) ?? "") : "",
    species: String(d(e).speciesId ?? ""),
    ai: num(d(e).aiLength)!,
    final: num(d(e).lengthCm)!,
  }));
  const aiErrors = count(
    ai.filter((e) => d(e).ok !== true),
    (e) => String(d(e).error ?? "unknown").slice(0, 120),
  );

  // ---------- technical
  const versions = count(real, (e) => e.app_version).map(([v, n]) => ({
    v,
    events: n,
    users: new Set(
      real
        .filter((e) => e.app_version === v && e.user_id)
        .map((e) => e.user_id),
    ).size,
    errors: real.filter((e) => e.app_version === v && e.name === "error")
      .length,
  }));
  const net = count(
    real.filter((e) => e.name === "session_start" || e.name === "app_open"),
    (e) => String(d(e).net ?? "not given"),
  );
  const loads = named("app_open")
    .map((e) => num(d(e).loadMs))
    .filter((x): x is number => x !== null && x > 0);
  const calls = named("api_call");
  const endpoints = count(calls, (e) => String(d(e).endpoint ?? "")).map(
    ([ep, n]) => {
      const mine = calls.filter((e) => d(e).endpoint === ep);
      const ms = mine
        .map((e) => num(d(e).ms))
        .filter((x): x is number => x !== null);
      const fails = mine.filter((e) => d(e).ok !== true).length;
      return {
        endpoint: ep,
        n,
        fails,
        rate: fails / n,
        avg: avg(ms),
        p95: pct(ms, 95),
      };
    },
  );
  const beats = ev.filter((e) => e.name === "heartbeat");
  const trackMs = beats
    .map((e) => num(d(e).trackMs))
    .filter((x): x is number => x !== null);
  if (trackMs.length)
    endpoints.push({
      endpoint: "/api/track (from heartbeats)",
      n: trackMs.length,
      fails: Math.max(0, ...beats.map((e) => num(d(e).trackFails) ?? 0)),
      rate: NaN,
      avg: avg(trackMs),
      p95: pct(trackMs, 95),
    });
  const sent = named("ai_result")
    .map((e) => num(d(e).sentBytes))
    .filter((x): x is number => x !== null && x > 0);
  const taken = named("photo_taken")
    .map((e) => num(d(e).bytes))
    .filter((x): x is number => x !== null && x > 0);
  const changes = real
    .filter((e) => e.name === "setting_change" || e.name === "consent_change")
    .reverse()
    .slice(0, 100)
    .map((e) => ({
      ts: e.ts,
      user: e.user_id ? (name.get(e.user_id) ?? "") : "",
      userId: e.user_id,
      kind: e.name === "consent_change" ? "consent" : "preference",
      key: String(d(e).key ?? ""),
      value: String(d(e).value ?? ""),
    }));

  return {
    activity: {
      online,
      dau: days[days.length - 1].active,
      wau,
      returning,
      totalUsers: users.length,
      d1: retention(1),
      d7: retention(7),
      days,
      inactive,
    },
    sessions: {
      count: lens.length,
      avg: avg(lens),
      median: pct(lens, 50),
      firstCheckInSession: {
        avg: avg(firstCheckSec),
        median: pct(firstCheckSec, 50),
        n: firstCheckSec.length,
      },
      signupToFirstCheck: {
        avg: avg(signupToCheck),
        median: pct(signupToCheck, 50),
        n: signupToCheck.length,
      },
      screenTime: [...screenTime.entries()].sort((a, b) => b[1] - a[1]),
      rows: sessionRows,
    },
    funnel,
    abandoned,
    features: { tabs, actions, screens, perUser, searches, noResult },
    ai: {
      requests: ai.length,
      ok: aiOk.length,
      failed: ai.length - aiOk.length,
      unsure: aiOk.filter((e) => d(e).unsure === true).length,
      avgMs: avg(aiMs),
      p95Ms: pct(aiMs, 95),
      tokIn,
      tokOut,
      aed: costAed(tokIn, tokOut),
      aedPerRequest: ai.length ? costAed(tokIn, tokOut) / ai.length : null,
      perUser: aiPerUser,
      lengthChecks: withAiLength.length,
      edited: aiVsFinal,
      meanEditCm: avg(aiVsFinal.map((x) => Math.abs(x.final - x.ai))),
      speciesChanged: named("verdict").filter(
        (e) => d(e).speciesChanged === true,
      ).length,
      errors: aiErrors,
    },
    tech: {
      versions,
      net,
      loadAvg: avg(loads),
      loadP95: pct(loads, 95),
      endpoints,
      sentAvg: avg(sent),
      takenAvg: avg(taken),
      changes,
    },
  };
}

export type Insights = Awaited<ReturnType<typeof insights>>;
