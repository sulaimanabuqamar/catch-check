// One user's full activity, in order: screens (with time on each), actions, AI checks, errors, feedback.
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { db, ID_RE } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";
import {
  describe,
  fmtDuration,
  fmtTime,
  getUser,
  userEvents,
  type EventRow,
} from "@/lib/admin-data";
import { ErrorDetail, LoginForm } from "@/components/admin/ui";

export const metadata = {
  title: "User — Catch Check admin",
  robots: { index: false, follow: false },
};

type P = Promise<{ id: string }>;
type SP = Promise<{ team?: string }>;

export default function UserPage({
  params,
  searchParams,
}: {
  params: P;
  searchParams: SP;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 text-ink">
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <Timeline params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Seconds on each screen: until the next screen in the same session, or the session's last event. */
function screenTimes(events: EventRow[]) {
  const out = new Map<string, number>();
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.name !== "screen_view") continue;
    let end: string | null = null;
    for (let j = i + 1; j < events.length; j++) {
      if (events[j].session_id !== e.session_id) break;
      end = events[j].ts;
      if (events[j].name === "screen_view") break;
    }
    if (end)
      out.set(
        e.id,
        (new Date(end).getTime() - new Date(e.ts).getTime()) / 1000,
      );
  }
  return out;
}

async function Timeline({
  params,
  searchParams,
}: {
  params: P;
  searchParams: SP;
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  if (!(await isAdmin())) return <LoginForm failed={false} />;
  const sql = db();
  if (!sql || !ID_RE.test(id)) return <p>Not found.</p>;
  const u = await getUser(sql, id);
  if (!u) return <p>Not found.</p>;
  const events = await userEvents(sql, id);
  const times = screenTimes(events);
  const shown = events.filter(
    (e) =>
      e.name !== "heartbeat" &&
      !(e.name === "api_call" && e.details?.ok === true),
  );

  // per-screen totals
  const totals = new Map<string, number>();
  for (const e of events)
    if (times.has(e.id))
      totals.set(
        e.screen ?? "",
        (totals.get(e.screen ?? "") ?? 0) + times.get(e.id)!,
      );
  const sessions = new Set(events.map((e) => e.session_id)).size;
  const bySession = new Map<string, { a: number; b: number }>();
  for (const e of events) {
    const t = new Date(e.ts).getTime();
    const k = e.session_id ?? "";
    const r = bySession.get(k);
    bySession.set(
      k,
      r ? { a: Math.min(r.a, t), b: Math.max(r.b, t) } : { a: t, b: t },
    );
  }
  const sessionSeconds = [...bySession.values()].reduce(
    (s, r) => s + (r.b - r.a) / 1000,
    0,
  );

  return (
    <div className="space-y-6">
      <Link
        href={`/admin${sp.team === "1" ? "?team=1" : ""}`}
        className="font-medium text-sea underline"
      >
        All users
      </Link>
      <div>
        <h1 className="text-2xl font-bold">
          {u.name}
          {u.internal && (
            <span className="ms-2 text-sm font-normal text-ink-soft">team</span>
          )}
        </h1>
        <p className="text-ink-soft">{u.email}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        {[
          ["Signed up", fmtTime(u.created_at)],
          ["First seen", fmtTime(u.first_seen)],
          ["Last active", fmtTime(u.last_active)],
          ["Language", u.lang],
          ["Where", [u.country, u.region].filter(Boolean).join(" / ")],
          ["Device", u.device],
          ["OS", [u.os, u.os_version].filter(Boolean).join(" ")],
          ["Browser", [u.browser, u.browser_version].filter(Boolean).join(" ")],
          ["Sessions", String(sessions)],
          ["Events", String(events.length)],
          ["Time in app", fmtDuration(sessionSeconds)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-ink-soft">{k}</dt>
            <dd className="font-medium">{v || "—"}</dd>
          </div>
        ))}
      </dl>

      {totals.size > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-bold">Time per screen</h2>
          <p className="text-sm">
            {[...totals.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([s, t]) => `${s} ${fmtDuration(t)}`)
              .join(", ")}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-4 text-sm">
        <a
          href={`/api/admin/csv?table=events&user=${u.id}&team=1`}
          className="font-medium text-sea underline"
        >
          Download this timeline (CSV)
        </a>
        <a
          href={`/api/admin/csv?table=events&user=${u.id}&team=1&anon=1`}
          className="font-medium text-sea underline"
        >
          CSV without name and email
        </a>
      </div>

      <p className="text-sm text-ink-soft">
        Heartbeats ({events.filter((e) => e.name === "heartbeat").length}) and
        successful API calls are hidden below; they still count towards time on
        screen.
      </p>
      <ol className="divide-y divide-line border-y border-line text-sm">
        {shown.map((e, i) => {
          const newSession =
            i === 0 || shown[i - 1].session_id !== e.session_id;
          const d = (e.details ?? {}) as Record<string, unknown>;
          const tone =
            e.name === "error"
              ? "text-release font-medium"
              : e.name === "feedback"
                ? "font-medium"
                : e.name === "screen_view"
                  ? "text-ink-soft"
                  : "";
          return (
            <li key={e.id} className="py-2">
              {newSession && (
                <p className="mb-1 font-bold">Session from {fmtTime(e.ts)}</p>
              )}
              <div className="flex gap-3">
                <span className="w-36 shrink-0 tabular-nums text-ink-soft">
                  {fmtTime(e.ts)}
                </span>
                <span className="w-32 shrink-0 text-ink-soft">{e.screen}</span>
                <div className={`flex-1 ${tone}`}>
                  {describe(e)}
                  {times.has(e.id) && (
                    <span className="text-ink-soft">
                      {" "}
                      (stayed {fmtDuration(times.get(e.id)!)})
                    </span>
                  )}
                  {e.name === "error" && <ErrorDetail e={e} />}
                  {e.name === "feedback" && (
                    <div className="mt-1 space-y-1 font-normal">
                      {d.wrong ? (
                        <p>What went wrong: {String(d.wrong)}</p>
                      ) : null}
                      {d.add ? (
                        <p>What would you add: {String(d.add)}</p>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
