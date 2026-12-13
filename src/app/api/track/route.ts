// Receives batches of app events (screens, actions, errors, feedback). One table underneath
// everything; every metric in /admin is computed from these rows. No IP, name or email in here.
import { NextResponse } from "next/server";
import { db, ensureSchema, sameOrigin, ID_RE } from "@/lib/db";

const NAME = /^[a-z][a-z0-9_:]{1,39}$/;
const DAY = 24 * 3600 * 1000;

type In = { ts?: unknown; screen?: unknown; name?: unknown; details?: unknown };

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req))
    return NextResponse.json({ ok: false }, { status: 403 });

  let b: {
    uid?: unknown;
    did?: unknown;
    sid?: unknown;
    v?: unknown;
    internal?: unknown;
    events?: unknown;
  };
  try {
    const text = await req.text(); // sendBeacon posts text/plain
    if (text.length > 200_000)
      return NextResponse.json({ ok: false }, { status: 413 });
    b = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const did = typeof b.did === "string" && ID_RE.test(b.did) ? b.did : null;
  const sid = typeof b.sid === "string" && ID_RE.test(b.sid) ? b.sid : null;
  let uid = typeof b.uid === "string" && ID_RE.test(b.uid) ? b.uid : null;
  const v = typeof b.v === "string" ? b.v.slice(0, 20) : null;
  if (!did || !sid || !Array.isArray(b.events))
    return NextResponse.json({ ok: false }, { status: 400 });

  const now = Date.now();
  const rows = (b.events as In[])
    .slice(0, 60)
    .filter((e) => typeof e.name === "string" && NAME.test(e.name))
    .map((e) => {
      const t = typeof e.ts === "string" ? Date.parse(e.ts) : NaN;
      let details = e.details && typeof e.details === "object" ? e.details : {};
      if (JSON.stringify(details).length > 8000) details = { truncated: true };
      return {
        ts: new Date(
          Number.isFinite(t) && Math.abs(t - now) < DAY ? t : now,
        ).toISOString(),
        screen: typeof e.screen === "string" ? e.screen.slice(0, 60) : null,
        name: e.name as string,
        details,
      };
    });
  if (rows.length === 0) return NextResponse.json({ ok: true, n: 0 });

  try {
    await ensureSchema(sql);
    let reset = false;
    let internal = b.internal === true;
    if (uid) {
      const u =
        (await sql`SELECT internal FROM app_users WHERE id = ${uid}`) as {
          internal: boolean;
        }[];
      if (u.length === 0) {
        uid = null; // account deleted or unknown: the phone signs up again
        reset = true;
      } else internal = internal || u[0].internal;
    }
    const first = rows.reduce((m, r) => (r.ts < m ? r.ts : m), rows[0].ts);
    const last = rows.reduce((m, r) => (r.ts > m ? r.ts : m), rows[0].ts);
    await sql`
      INSERT INTO app_sessions (id, user_id, device_id, started_at, last_seen, internal, app_version)
      VALUES (${sid}, ${uid}, ${did}, ${first}, ${last}, ${internal}, ${v})
      ON CONFLICT (id) DO UPDATE SET
        last_seen = GREATEST(app_sessions.last_seen, EXCLUDED.last_seen),
        started_at = LEAST(app_sessions.started_at, EXCLUDED.started_at),
        user_id = COALESCE(app_sessions.user_id, EXCLUDED.user_id),
        internal = app_sessions.internal OR EXCLUDED.internal`;
    await sql`
      INSERT INTO app_events (user_id, device_id, session_id, ts, screen, name, details, internal, app_version)
      SELECT ${uid}, ${did}, ${sid}, t.ts, t.screen, t.name, t.details, ${internal}, ${v}
      FROM json_to_recordset(${JSON.stringify(rows)}::json) AS t(ts timestamptz, screen text, name text, details jsonb)`;
    if (uid) {
      await sql`
        UPDATE app_users SET last_active = GREATEST(COALESCE(last_active, ${last}::timestamptz), ${last}::timestamptz),
          internal = internal OR ${internal}
        WHERE id = ${uid}`;
    }
    return NextResponse.json({ ok: true, n: rows.length, reset });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
