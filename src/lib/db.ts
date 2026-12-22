// Beta analytics storage (Neon Postgres via Vercel). Server-only.
// Names and emails live only in app_users and are shown only behind the /admin password.
// No IP address is ever stored: country and region come from Vercel's geo headers.
import { neon } from "@neondatabase/serverless";

export type Sql = NonNullable<ReturnType<typeof db>>;

export function db() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

let ready: Promise<unknown> | null = null;

export function ensureSchema(sql: Sql) {
  ready ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS app_users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        lang TEXT,
        country TEXT,
        region TEXT,
        device TEXT,
        os TEXT,
        os_version TEXT,
        browser TEXT,
        browser_version TEXT,
        first_seen TIMESTAMPTZ,
        last_active TIMESTAMPTZ,
        internal BOOLEAN NOT NULL DEFAULT false,
        consent_text TEXT
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS app_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        device_id TEXT,
        started_at TIMESTAMPTZ NOT NULL,
        last_seen TIMESTAMPTZ NOT NULL,
        internal BOOLEAN NOT NULL DEFAULT false,
        app_version TEXT
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS app_events (
        id BIGSERIAL PRIMARY KEY,
        user_id TEXT,
        device_id TEXT,
        session_id TEXT,
        ts TIMESTAMPTZ NOT NULL,
        screen TEXT,
        name TEXT NOT NULL,
        details JSONB,
        internal BOOLEAN NOT NULL DEFAULT false,
        app_version TEXT,
        received_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    // Photos people chose to share for training (Settings): the image the AI saw and its labels.
    await sql`
      CREATE TABLE IF NOT EXISTS app_train_photos (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        device_id TEXT,
        ts TIMESTAMPTZ NOT NULL DEFAULT now(),
        kind TEXT NOT NULL,
        image TEXT NOT NULL,
        width INT,
        height INT,
        ai JSONB,
        final JSONB,
        internal BOOLEAN NOT NULL DEFAULT false
      )`;
    await sql`CREATE INDEX IF NOT EXISTS app_train_user ON app_train_photos (user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_user ON app_events (user_id, ts)`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_name ON app_events (name, ts)`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_device ON app_events (device_id)`;
    await sql`CREATE INDEX IF NOT EXISTS app_sessions_user ON app_sessions (user_id)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Same-origin check: only this app's own pages may write. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true; // sendBeacon from same page may omit origin on some browsers
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Country and region codes from Vercel's edge (never the IP). */
export function geo(req: Request) {
  const h = req.headers;
  const dec = (v: string | null) => {
    if (!v) return null;
    try {
      return decodeURIComponent(v).slice(0, 64);
    } catch {
      return v.slice(0, 64);
    }
  };
  return {
    country: dec(h.get("x-vercel-ip-country")),
    region: dec(h.get("x-vercel-ip-country-region")),
  };
}

export const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
