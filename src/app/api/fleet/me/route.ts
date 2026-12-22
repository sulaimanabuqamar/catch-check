// The boat this person joined (only their own boat's name; never other boats).
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { membership } from "@/lib/fleet";

export async function GET(req: Request) {
  const sql = db();
  const key = userKey(clientIds(req));
  if (!sql || !key) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const m = await membership(sql, key);
    return NextResponse.json({ ok: true, boat: m ? { name: m.boat_name, company: m.company_name } : null });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
