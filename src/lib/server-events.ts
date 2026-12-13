// Writes events from the server side (sign-up, AI requests). Server-only.
import { type Sql, ensureSchema, ID_RE } from "./db";

export type ServerEvent = {
  userId: string | null;
  deviceId: string | null;
  sessionId: string | null;
  screen: string | null;
  name: string;
  details: Record<string, unknown>;
  internal: boolean;
  appVersion: string | null;
};

const ok = (v: string | null | undefined) => (v && ID_RE.test(v) ? v : null);

export async function logEvent(sql: Sql, e: ServerEvent) {
  await ensureSchema(sql);
  await sql`
    INSERT INTO app_events (user_id, device_id, session_id, ts, screen, name, details, internal, app_version)
    VALUES (${ok(e.userId)}, ${ok(e.deviceId)}, ${ok(e.sessionId)}, now(), ${e.screen}, ${e.name},
            ${JSON.stringify(e.details)}::jsonb, ${e.internal}, ${e.appVersion})`;
}

/** Ids the app sends in headers with server calls, so the server can log against the right user. */
export function clientIds(req: Request) {
  const h = req.headers;
  return {
    userId: ok(h.get("x-cc-uid")),
    deviceId: ok(h.get("x-cc-did")),
    sessionId: ok(h.get("x-cc-sid")),
    internal: h.get("x-cc-internal") === "1",
    appVersion: (h.get("x-cc-v") ?? "").slice(0, 20) || null,
    screen: (h.get("x-cc-screen") ?? "").slice(0, 60) || null,
  };
}
