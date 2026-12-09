// Anonymous proof counter. Stores only: kind, species id, verdict, yes/no, day.
// No IP address, name, phone, location or photo is stored. Demo mode never calls this.
import { NextResponse } from "next/server";
import { SPECIES } from "@/data/species";
import { db, ensureTable } from "@/lib/db";

const VERDICTS = ["KEEP", "RELEASE", "CLOSED", "PROTECTED", "LIMIT"];

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false, reason: "counter not configured" }, { status: 503 });

  // only this app's own pages may write
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });

  let body: { kind?: string; speciesId?: string; verdict?: string; wouldHaveKept?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const kind = body.kind === "check" || body.kind === "answer" ? body.kind : null;
  const speciesOk = SPECIES.some((s) => s.id === body.speciesId);
  const verdictOk = VERDICTS.includes(body.verdict ?? "");
  if (!kind || !speciesOk || !verdictOk) return NextResponse.json({ ok: false }, { status: 400 });
  if (kind === "answer" && (body.verdict === "KEEP" || typeof body.wouldHaveKept !== "boolean")) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const day = new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 10);
  try {
    await ensureTable(sql);
    await sql`
      INSERT INTO events (kind, species_id, verdict, would_have_kept, day)
      VALUES (${kind}, ${body.speciesId!}, ${body.verdict!}, ${kind === "answer" ? body.wouldHaveKept! : null}, ${day})`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
