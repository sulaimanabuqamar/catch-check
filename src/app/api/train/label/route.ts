// The fish, length and result a person confirmed for a photo they shared for training.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { labelFinal } from "@/lib/train-store";

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  let b: { id?: unknown; speciesId?: unknown; lengthCm?: unknown; verdict?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof b.id !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  const final = {
    speciesId: typeof b.speciesId === "string" ? b.speciesId.slice(0, 40) : null,
    lengthCm: typeof b.lengthCm === "number" && Number.isFinite(b.lengthCm) ? b.lengthCm : null,
    verdict: typeof b.verdict === "string" ? b.verdict.slice(0, 20) : null,
  };
  try {
    await labelFinal(sql, b.id, clientIds(req).deviceId, final);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
