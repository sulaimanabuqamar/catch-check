// CSV downloads for /admin. Refused without the admin cookie.
// anon=1 removes names and emails (and masks email addresses typed into feedback or errors).
import { db, ID_RE } from "@/lib/db";
import { isAdminRequest } from "@/lib/admin-auth";
import {
  describe,
  fmtTime,
  listEvents,
  listUsers,
  redactEmails,
  toCsv,
  userEvents,
  getUser,
  type EventRow,
} from "@/lib/admin-data";

export async function GET(req: Request) {
  if (!isAdminRequest(req))
    return new Response("Unauthorized", { status: 401 });
  const sql = db();
  if (!sql) return new Response("Database not connected", { status: 503 });
  const url = new URL(req.url);
  const table = url.searchParams.get("table") ?? "users";
  const anon = url.searchParams.get("anon") === "1";
  const team = url.searchParams.get("team") === "1";
  const user = url.searchParams.get("user");
  let csv = "";

  const ev = (e: EventRow) => {
    const d = (e.details ?? {}) as Record<string, unknown>;
    return {
      time_uae: fmtTime(e.ts),
      ts_utc: new Date(e.ts).toISOString(),
      user_id: e.user_id,
      name: anon ? undefined : e.user_name,
      email: anon ? undefined : e.user_email,
      device_id: e.device_id,
      session_id: e.session_id,
      screen: e.screen,
      event: e.name,
      summary: anon ? redactEmails(describe(e)) : describe(e),
      details: anon ? redactEmails(JSON.stringify(d)) : JSON.stringify(d),
      team: e.internal,
      app_version: e.app_version,
      kind: d.kind,
      message: anon ? redactEmails(d.message) : d.message,
      stack: d.stack,
      last_actions: Array.isArray(d.last)
        ? (d.last as { ts: string; screen: string; name: string; d?: string }[])
            .map(
              (a) =>
                `${fmtTime(a.ts)} ${a.screen} ${a.name}${a.d ? ` (${a.d})` : ""}`,
            )
            .join(" | ")
        : "",
      source: d.source,
      rating: d.rating,
      what_went_wrong: anon ? redactEmails(d.wrong) : d.wrong,
      what_would_you_add: anon ? redactEmails(d.add) : d.add,
      os: e.os,
      browser: e.browser,
      device: e.device,
    };
  };
  const named = (cols: string[]) =>
    anon ? cols.filter((c) => c !== "name" && c !== "email") : cols;

  if (table === "users") {
    const rows = await listUsers(sql, team);
    csv = toCsv(
      rows.map((u) => ({
        user_id: u.id,
        name: u.name,
        email: u.email,
        signed_up_uae: fmtTime(u.created_at),
        lang: u.lang,
        country: u.country,
        region: u.region,
        device: u.device,
        os: u.os,
        os_version: u.os_version,
        browser: u.browser,
        browser_version: u.browser_version,
        first_seen_uae: fmtTime(u.first_seen),
        last_active_uae: fmtTime(u.last_active),
        sessions: u.sessions,
        seconds_in_app: u.seconds,
        checks: u.checks,
        errors: u.errors,
        feedback: u.feedback,
        team: u.internal,
      })),
      named([
        "user_id",
        "name",
        "email",
        "signed_up_uae",
        "lang",
        "country",
        "region",
        "device",
        "os",
        "os_version",
        "browser",
        "browser_version",
        "first_seen_uae",
        "last_active_uae",
        "sessions",
        "seconds_in_app",
        "checks",
        "errors",
        "feedback",
        "team",
      ]),
    );
  } else if (table === "errors") {
    const rows = (await listEvents(sql, "error", team, 5000)).map(ev);
    csv = toCsv(
      rows,
      named([
        "time_uae",
        "user_id",
        "name",
        "email",
        "screen",
        "kind",
        "message",
        "stack",
        "last_actions",
        "device",
        "os",
        "browser",
        "app_version",
        "team",
      ]),
    );
  } else if (table === "feedback") {
    const rows = (await listEvents(sql, "feedback", team, 5000)).map(ev);
    csv = toCsv(
      rows,
      named([
        "time_uae",
        "user_id",
        "name",
        "email",
        "source",
        "rating",
        "what_went_wrong",
        "what_would_you_add",
        "app_version",
        "team",
      ]),
    );
  } else if (table === "events") {
    let rows: EventRow[];
    if (user && ID_RE.test(user)) {
      const u = await getUser(sql, user);
      rows = (await userEvents(sql, user)).map((e) => ({
        ...e,
        user_name: u?.name ?? null,
        user_email: u?.email ?? null,
      }));
    } else rows = (await listEvents(sql, null, team, 20000)).reverse();
    csv = toCsv(
      rows.map(ev),
      named([
        "time_uae",
        "ts_utc",
        "user_id",
        "name",
        "email",
        "device_id",
        "session_id",
        "screen",
        "event",
        "summary",
        "details",
        "app_version",
        "team",
      ]),
    );
  } else return new Response("Unknown table", { status: 400 });

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="catch-check-${table}${user ? "-user" : ""}${anon ? "-anonymous" : ""}-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
