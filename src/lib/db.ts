// Anonymous proof counter storage (Neon Postgres via Vercel). Server-only.
import { neon } from "@neondatabase/serverless";

export function db() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

let ready: Promise<unknown> | null = null;

/** One row per event. No IP, name, phone, location or photo — only these columns. */
export function ensureTable(sql: NonNullable<ReturnType<typeof db>>) {
  ready ??= sql`
    CREATE TABLE IF NOT EXISTS events (
      id BIGSERIAL PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('check', 'answer')),
      species_id TEXT NOT NULL,
      verdict TEXT NOT NULL,
      would_have_kept BOOLEAN,
      day DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  return ready;
}
