// Queries behind /admin and its CSV downloads. Server-only; callers must check isAdmin first.
import { type Sql, ensureSchema } from "./db";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  lang: string | null;
  country: string | null;
  region: string | null;
  device: string | null;
  os: string | null;
  os_version: string | null;
  browser: string | null;
  browser_version: string | null;
  first_seen: string | null;
  last_active: string | null;
  internal: boolean;
  sessions: number;
  seconds: number;
  checks: number;
  errors: number;
  feedback: number;
};

export type EventRow = {
  id: string;
  user_id: string | null;
  device_id: string | null;
  session_id: string | null;
  ts: string;
  screen: string | null;
  name: string;
  details: Record<string, unknown> | null;
  internal: boolean;
  app_version: string | null;
  user_name?: string | null;
  user_email?: string | null;
  os?: string | null;
  browser?: string | null;
  device?: string | null;
};

export async function listUsers(sql: Sql, team: boolean) {
  await ensureSchema(sql);
  return (await sql`
    SELECT u.*, COALESCE(s.sessions, 0)::int AS sessions, COALESCE(s.seconds, 0)::int AS seconds,
      COALESCE(e.checks, 0)::int AS checks, COALESCE(e.errors, 0)::int AS errors, COALESCE(e.feedback, 0)::int AS feedback
    FROM app_users u
    LEFT JOIN (
      SELECT user_id, count(*) AS sessions, sum(extract(epoch FROM last_seen - started_at)) AS seconds
      FROM app_sessions GROUP BY user_id) s ON s.user_id = u.id
    LEFT JOIN (
      SELECT user_id,
        count(*) FILTER (WHERE name = 'verdict') AS checks,
        count(*) FILTER (WHERE name = 'error') AS errors,
        count(*) FILTER (WHERE name = 'feedback') AS feedback
      FROM app_events GROUP BY user_id) e ON e.user_id = u.id
    WHERE ${team} OR NOT u.internal
    ORDER BY u.created_at DESC`) as UserRow[];
}

export async function getUser(sql: Sql, id: string) {
  await ensureSchema(sql);
  const rows =
    (await sql`SELECT * FROM app_users WHERE id = ${id}`) as UserRow[];
  return rows[0] ?? null;
}

export async function userEvents(sql: Sql, id: string) {
  return (await sql`
    SELECT id::text, user_id, device_id, session_id, ts, screen, name, details, internal, app_version
    FROM app_events WHERE user_id = ${id} ORDER BY ts, id LIMIT 5000`) as EventRow[];
}

export async function listEvents(
  sql: Sql,
  name: string | null,
  team: boolean,
  limit = 1000,
) {
  await ensureSchema(sql);
  return (await sql`
    SELECT e.id::text, e.user_id, e.device_id, e.session_id, e.ts, e.screen, e.name, e.details, e.internal, e.app_version,
      u.name AS user_name, u.email AS user_email, u.os, u.browser, u.device
    FROM app_events e LEFT JOIN app_users u ON u.id = e.user_id
    WHERE (${name}::text IS NULL OR e.name = ${name}) AND (${team} OR NOT e.internal)
    ORDER BY e.ts DESC LIMIT ${limit}`) as EventRow[];
}

export async function summary(sql: Sql, team: boolean) {
  await ensureSchema(sql);
  const r = (await sql`
    SELECT
      (SELECT count(*) FROM app_users WHERE ${team} OR NOT internal)::int AS users,
      (SELECT count(DISTINCT email) FROM app_users WHERE ${team} OR NOT internal)::int AS people,
      (SELECT count(*) FROM app_users WHERE (${team} OR NOT internal)
         AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Dubai') AT TIME ZONE 'Asia/Dubai')::int AS today,
      (SELECT count(*) FROM app_events WHERE name = 'verdict' AND (${team} OR NOT internal)
         AND NOT COALESCE((details->>'demo')::boolean, false))::int AS checks,
      (SELECT count(*) FROM app_events WHERE name = 'verdict' AND details->>'verdict' <> 'KEEP' AND (${team} OR NOT internal)
         AND NOT COALESCE((details->>'demo')::boolean, false))::int AS released,
      (SELECT count(*) FROM app_events WHERE name = 'proof_answer' AND (details->>'wouldHaveKept')::boolean AND (${team} OR NOT internal)
         AND NOT COALESCE((details->>'demo')::boolean, false))::int AS saved,
      (SELECT count(*) FROM app_events WHERE name = 'error' AND (${team} OR NOT internal))::int AS errors,
      (SELECT count(*) FROM app_events WHERE name = 'feedback' AND (${team} OR NOT internal))::int AS feedback`) as Record<
    string,
    number
  >[];
  return r[0];
}

// ---------- formatting shared by the pages and the CSVs

export function fmtTime(ts: string | Date | null) {
  if (!ts) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}

export function fmtDuration(sec: number | null) {
  if (sec === null || !Number.isFinite(sec)) return "";
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** One readable line for an event. */
export function describe(e: EventRow): string {
  const d = (e.details ?? {}) as Record<string, unknown>;
  const demo = d.demo ? " (demo)" : "";
  switch (e.name) {
    case "app_open":
      return `Opened the app${d.standalone ? " (home-screen app)" : ""}${d.ref ? ` from ${str(d.ref)}` : ""}${d.net ? `, network ${str(d.net)}` : ""}${d.loadMs ? `, loaded in ${str(d.loadMs)} ms` : ""}`;
    case "session_start":
      return `New session${d.net ? `, network ${str(d.net)}` : ""}`;
    case "screen_view":
      return `Screen: ${str(e.screen)}`;
    case "signup":
      return `Signed up (${str(d.lang)}, ${str(d.device)}, ${str(d.os)}, ${str(d.browser)})${d.returning ? ", email used before" : ""}`;
    case "tab_click":
      return `Tapped tab ${str(d.tab)}`;
    case "camera_open":
      return "Opened the camera";
    case "photo_taken":
      return `Took a photo (${Math.round(Number(d.bytes) / 1024)} KB)${d.ms != null ? `, ${Math.round(Number(d.ms) / 1000)} s after opening the camera` : ""}`;
    case "camera_cancel":
      return `Closed the camera without a photo after ${Math.round(Number(d.ms) / 1000)} s (${str(d.how)})`;
    case "camera_reload":
      return `The page reloaded ${Math.round(Number(d.ms) / 1000)} s after the camera opened; no photo reached the app`;
    case "ai_result":
      return d.ok
        ? `AI answered in ${str(d.ms)} ms: ${str(d.speciesId) || "fish not sure"}, ${d.lengthCm != null ? `${str(d.lengthCm)} cm` : "no length"}${d.unsure ? ", flagged check length" : ""}`
        : `AI failed after ${str(d.ms)} ms${d.status ? ` (HTTP ${str(d.status)})` : ""}${d.offline ? ", offline" : ""}`;
    case "ai_request":
      return d.ok
        ? `AI request (server): ${str(d.ms)} ms, ${str(d.tries)} reading(s), ${str(d.inputTokens)} in / ${str(d.outputTokens)} out tokens`
        : `AI request failed (server): ${str(d.error)}`;
    case "species_pick":
      return `Chose ${str(d.id)} (${d.via === "candidate" ? "from AI suggestions" : "from the list"})${d.aiSpecies && d.aiSpecies !== d.id ? `, AI had said ${str(d.aiSpecies)}` : ""}`;
    case "type_length_start":
      return "Chose to type the length";
    case "measure_tap_done":
      return `Measured by tapping: ${str(d.lengthCm)} cm`;
    case "verdict":
      return `Verdict ${str(d.verdict)}: ${str(d.speciesId)} ${d.lengthCm != null ? `${str(d.lengthCm)} cm` : ""}${d.aiLength != null && d.lengthEdited ? ` (AI said ${str(d.aiLength)} cm)` : ""}${demo}`;
    case "kept_choice":
      return d.kept ? `Kept the fish${demo}` : `Released the fish${demo}`;
    case "proof_answer":
      return `Would have kept it: ${d.wouldHaveKept ? "yes" : "no"}${demo}`;
    case "feedback":
      return `Feedback (${d.source === "first_verdict" ? "after first check" : "report a problem"}): rating ${d.rating ?? "none"}${d.who ? `, ${whoText(d.who)}` : ""}${d.fromDhafra != null ? `, ${dhafraText(d.fromDhafra)}` : ""}`;
    case "feedback_skipped":
      return "Skipped the feedback";
    case "error":
      return `Error (${str(d.kind)}): ${str(d.message)}`;
    case "setting_change":
    case "consent_change":
      return `Changed ${str(d.key)} to ${str(d.value)}`;
    case "fish_search":
      return `Searched "${str(d.q)}": ${str(d.results)} result(s)${Number(d.results) === 0 ? " (no results)" : ""}`;
    case "fish_open":
      return `Opened fish ${str(d.id)}`;
    case "report_copy":
      return "Copied a catch report";
    case "report_problem_open":
      return "Opened Report a problem";
    case "clear_data":
      return "Cleared trips on the phone";
    case "heartbeat":
      return "Still active";
    case "api_call":
      return `${str(d.endpoint)} ${d.ok ? "answered" : "failed"} (HTTP ${str(d.status)}) in ${str(d.ms)} ms${d.offline ? ", offline" : ""}`;
    default:
      return `${e.name} ${JSON.stringify(d).slice(0, 200)}`;
  }
}

// ---------- CSV

export function toCsv(rows: Record<string, unknown>[], cols: string[]) {
  const cell = (v: unknown) => {
    const s =
      v === null || v === undefined
        ? ""
        : typeof v === "object"
          ? JSON.stringify(v)
          : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return (
    "﻿" +
    [
      cols.join(","),
      ...rows.map((r) => cols.map((c) => cell(r[c])).join(",")),
    ].join("\r\n") +
    "\r\n"
  );
}

export const redactEmails = (s: unknown) =>
  typeof s === "string" ? s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]") : s;

/** Tester profile from the feedback form, in plain words. */
export function whoText(w: unknown): string {
  return w === "fish_uae"
    ? "fishes in the UAE"
    : w === "fish_sometimes"
      ? "fishes sometimes"
      : w === "knows_angler"
        ? "doesn't fish, knows someone who does"
        : w === "other"
          ? "other"
          : "";
}
export function dhafraText(v: unknown): string {
  return v === true
    ? "from Al Dhafra"
    : v === false
      ? "not from Al Dhafra"
      : "";
}
