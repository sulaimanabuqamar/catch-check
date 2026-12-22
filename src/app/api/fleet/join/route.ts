// A fisherman joins a boat with its invite code and agrees to share their checks with the owner.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { ensureFleet } from "@/lib/fleet";

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  let b: { code?: unknown; consent?: unknown; consentText?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const code = typeof b.code === "string" ? b.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  if (!key || code.length !== 6 || b.consent !== true || typeof b.consentText !== "string")
    return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureFleet(sql);
    const boat = (await sql`
      SELECT b.id, b.name, c.name AS company FROM fleet_boats b JOIN fleet_companies c ON c.id = b.company_id
      WHERE b.code = ${code}`) as { id: string; name: string; company: string }[];
    if (!boat[0]) return NextResponse.json({ ok: false, reason: "code" }, { status: 404 });
    await sql`
      INSERT INTO fleet_members (user_key, boat_id, consent_text) VALUES (${key}, ${boat[0].id}, ${b.consentText.slice(0, 500)})
      ON CONFLICT (user_key) DO UPDATE SET boat_id = EXCLUDED.boat_id, joined_at = now(), consent_text = EXCLUDED.consent_text`;
    return NextResponse.json({ ok: true, boat: boat[0].name, company: boat[0].company });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
