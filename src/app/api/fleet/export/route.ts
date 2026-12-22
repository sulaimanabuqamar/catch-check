// The catch report as a CSV file for the owner (last 30 days). Fishermen appear as numbers, never names.
import { db } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { ensureFleet } from "@/lib/fleet";
import { rowsFor } from "@/lib/fleet-report";
import { findSpecies } from "@/data/species";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  const sql = db();
  const url = new URL(req.url);
  // a download link cannot send headers, so the ids come in the query
  const ids = clientIds(req);
  const key = userKey({ ...ids, userId: ids.userId ?? url.searchParams.get("uid"), deviceId: ids.deviceId ?? url.searchParams.get("did") });
  if (!sql || !key) return new Response("not available", { status: 400 });
  await ensureFleet(sql);
  const r = await rowsFor(sql, key);
  if (!r) return new Response("no company", { status: 404 });
  const head = ["date", "time (UAE)", "boat", "fisherman", "photo type", "fish", "length cm", "result", "what was done"];
  const lines = [head.join(",")];
  for (const x of r.rows) {
    const s = x.species ? findSpecies(x.species) : null;
    const time = new Date(new Date(x.ts).getTime() + 4 * 3600_000).toISOString().slice(11, 16);
    lines.push(
      [x.day, time, x.boat_name, `Fisherman ${r.fisherman(x)}`, x.kind === "batch" ? "whole catch" : "one fish", s ? `${s.local} (${s.ar})` : "", x.length_cm ?? "", x.result ?? "", x.action ?? ""]
        .map(cell)
        .join(","),
    );
  }
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="catch-report-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
