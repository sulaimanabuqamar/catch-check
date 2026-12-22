// "Delete my account": removes the user's sign-up row, sessions and events from the server.
import { NextResponse } from "next/server";
import { db, ensureSchema, sameOrigin, ID_RE } from "@/lib/db";

export async function DELETE(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req))
    return NextResponse.json({ ok: false }, { status: 403 });
  let b: { uid?: unknown; did?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const uid = typeof b.uid === "string" && ID_RE.test(b.uid) ? b.uid : null;
  const did = typeof b.did === "string" && ID_RE.test(b.did) ? b.did : null;
  if (!uid || !did) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureSchema(sql);
    // the id and this phone's device id must belong together
    const own =
      (await sql`SELECT 1 FROM app_events WHERE user_id = ${uid} AND device_id = ${did} LIMIT 1`) as unknown[];
    if (own.length === 0)
      return NextResponse.json({ ok: false }, { status: 403 });
    await sql`DELETE FROM app_events WHERE user_id = ${uid} OR device_id = ${did}`;
    await sql`DELETE FROM app_train_photos WHERE user_id = ${uid} OR device_id = ${did}`;
    await sql`DELETE FROM app_sessions WHERE user_id = ${uid} OR device_id = ${did}`;
    await sql`DELETE FROM app_users WHERE id = ${uid}`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
