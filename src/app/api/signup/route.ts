// Beta sign-up: name + email + consent. Name and email are stored only in app_users,
// never in events, logs or public pages. Country/region come from Vercel's geo headers; no IP is stored.
import { NextResponse } from "next/server";
import { db, ensureSchema, geo, sameOrigin, ID_RE } from "@/lib/db";
import { parseUA } from "@/lib/ua";
import { logEvent } from "@/lib/server-events";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  const sql = db();
  if (!sql)
    return NextResponse.json(
      { ok: false, reason: "not configured" },
      { status: 503 },
    );
  if (!sameOrigin(req))
    return NextResponse.json({ ok: false }, { status: 403 });

  let b: {
    name?: unknown;
    email?: unknown;
    consent?: unknown;
    consentText?: unknown;
    lang?: unknown;
    deviceId?: unknown;
    sessionId?: unknown;
    internal?: unknown;
    appVersion?: unknown;
    hints?: { platformVersion?: unknown; touch?: unknown };
  };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const name =
    typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (name.length < 2 || name.length > 80)
    return NextResponse.json({ ok: false, reason: "name" }, { status: 400 });
  if (email.length > 254 || !EMAIL.test(email))
    return NextResponse.json({ ok: false, reason: "email" }, { status: 400 });
  if (b.consent !== true)
    return NextResponse.json({ ok: false, reason: "consent" }, { status: 400 });

  const did =
    typeof b.deviceId === "string" && ID_RE.test(b.deviceId)
      ? b.deviceId
      : null;
  const sid =
    typeof b.sessionId === "string" && ID_RE.test(b.sessionId)
      ? b.sessionId
      : null;
  const lang = b.lang === "ar" ? "ar" : "en";
  const internal = b.internal === true;
  const appVersion =
    typeof b.appVersion === "string" ? b.appVersion.slice(0, 20) : null;
  const consentText =
    typeof b.consentText === "string" ? b.consentText.slice(0, 1000) : null;
  const d = parseUA(req.headers.get("user-agent") ?? "", {
    platformVersion:
      typeof b.hints?.platformVersion === "string"
        ? b.hints.platformVersion
        : undefined,
    touch: typeof b.hints?.touch === "number" ? b.hints.touch : undefined,
  });
  const g = geo(req);

  try {
    await ensureSchema(sql);
    // a new id for every sign-up (an email alone never gives access to an earlier account);
    // /admin groups sign-ups that share an email
    const seen =
      (await sql`SELECT count(*)::int AS n FROM app_users WHERE email = ${email}`) as {
        n: number;
      }[];
    const returning = seen[0].n > 0;
    const uid = crypto.randomUUID();
    await sql`
      INSERT INTO app_users (id, name, email, lang, country, region, device, os, os_version, browser,
                             browser_version, first_seen, last_active, internal, consent_text)
      VALUES (${uid}, ${name}, ${email}, ${lang}, ${g.country}, ${g.region}, ${d.device}, ${d.os}, ${d.osVersion},
              ${d.browser}, ${d.browserVersion},
              COALESCE((SELECT min(ts) FROM app_events WHERE device_id = ${did} AND user_id IS NULL), now()),
              now(), ${internal}, ${consentText})`;
    // events this phone sent before signing up (app opened, language picked) now belong to the user
    if (did) {
      await sql`UPDATE app_events SET user_id = ${uid} WHERE device_id = ${did} AND user_id IS NULL`;
      await sql`UPDATE app_sessions SET user_id = ${uid} WHERE device_id = ${did} AND user_id IS NULL`;
    }
    await logEvent(sql, {
      userId: uid,
      deviceId: did,
      sessionId: sid,
      screen: "signup",
      name: "signup",
      details: {
        returning,
        lang,
        device: d.device,
        os: d.os,
        browser: d.browser,
        country: g.country,
      },
      internal,
      appVersion,
    });
    return NextResponse.json({ ok: true, uid });
  } catch {
    return NextResponse.json({ ok: false, reason: "server" }, { status: 500 });
  }
}
