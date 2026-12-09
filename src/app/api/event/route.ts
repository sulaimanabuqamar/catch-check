// Anonymous proof counter. Stores only: kind, species id, verdict, yes/no, day.
// No IP address, name, phone, location or photo is stored.
import { NextResponse } from "next/server";
import { SPECIES } from "@/data/species";

const VERDICTS = ["KEEP", "RELEASE", "CLOSED", "PROTECTED", "LIMIT"];

export async function POST(req: Request) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, reason: "counter not configured" }, { status: 503 });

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

  const row = {
    kind,
    species_id: body.speciesId,
    verdict: body.verdict,
    would_have_kept: kind === "answer" ? Boolean(body.wouldHaveKept) : null,
    day: new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 10),
  };
  const res = await fetch(`${url}/rest/v1/events`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
  return NextResponse.json({ ok: res.ok }, { status: res.ok ? 200 : 502 });
}
