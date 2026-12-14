// Beta admin: who signed up, what they did, what broke, what they said. Password only.
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";
import {
  fmtDuration,
  fmtTime,
  listEvents,
  listUsers,
  summary,
  whoText,
  type EventRow,
} from "@/lib/admin-data";
import { ErrorDetail, LoginForm } from "@/components/admin/ui";
import Insights from "@/components/admin/Insights";

export const metadata = {
  title: "Admin — Catch Check",
  robots: { index: false, follow: false },
};

type SP = Promise<{ view?: string; team?: string; e?: string }>;

export default function AdminPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 text-ink">
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Admin({ searchParams }: { searchParams: SP }) {
  await connection();
  const sp = await searchParams;
  if (!(await isAdmin())) return <LoginForm failed={sp.e === "1"} />;
  const sql = db();
  if (!sql) return <p>The database is not connected.</p>;

  const team = sp.team === "1";
  const view =
    sp.view === "errors" || sp.view === "feedback" || sp.view === "insights"
      ? sp.view
      : "users";
  const s = await summary(sql, team);
  const q = (v: string, t = team) => `/admin?view=${v}${t ? "&team=1" : ""}`;
  const csv = (table: string, anon: boolean) =>
    `/api/admin/csv?table=${table === "insights" ? "sessions" : table}${anon ? "&anon=1" : ""}${team ? "&team=1" : ""}`;

  const stat = (n: number, label: string) => (
    <div>
      <p className="text-3xl font-bold">{n}</p>
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Catch Check admin</h1>
        <div className="flex items-center gap-4">
          <Link
            href={q(view, !team)}
            className="font-medium text-sea underline"
          >
            {team ? "Hide team devices" : "Show team devices"}
          </Link>
          <form method="post" action="/api/admin/logout">
            <button className="font-medium text-ink-soft underline">
              Sign out
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-y border-line py-4 sm:grid-cols-4 lg:grid-cols-8">
        {stat(s.users, "sign-ups")}
        {stat(s.people, "different emails")}
        {stat(s.today, "signed up today")}
        {stat(s.checks, "fish checked")}
        {stat(s.released, "told to release")}
        {stat(s.saved, "would have kept it")}
        {stat(s.errors, "errors")}
        {stat(s.feedback, "feedback")}
      </div>
      <p className="text-sm text-ink-soft">
        {team ? "Including" : "Excluding"} team devices (opened with
        ?t=internal). Demo-mode checks are never counted.
      </p>

      <nav className="flex gap-2 border-b border-line">
        {(["users", "insights", "errors", "feedback"] as const).map((v) => (
          <Link
            key={v}
            href={q(v)}
            className={`-mb-px border-b-2 px-3 py-2 font-medium capitalize ${view === v ? "border-ink" : "border-transparent text-ink-soft"}`}
          >
            {v}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap gap-4 text-sm">
        <a href={csv(view, false)} className="font-medium text-sea underline">
          {view === "insights" ? "Download sessions CSV" : "Download CSV"}
        </a>
        <a href={csv(view, true)} className="font-medium text-sea underline">
          Download CSV without names and emails
        </a>
        <a
          href={csv("events", true)}
          className="font-medium text-sea underline"
        >
          All events (CSV without names and emails)
        </a>
      </div>

      {view === "users" && <Users team={team} />}
      {view === "errors" && <Errors team={team} />}
      {view === "feedback" && <Feedback team={team} />}
      {view === "insights" && <Insights team={team} />}
    </div>
  );
}

const th = "whitespace-nowrap px-2 py-2 text-start font-medium text-ink-soft";
const td = "px-2 py-2 align-top";

async function Users({ team }: { team: boolean }) {
  const users = await listUsers(db()!, team);
  if (users.length === 0)
    return <p className="text-ink-soft">No sign-ups yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line">
          <tr>
            {[
              "Name",
              "Email",
              "Signed up",
              "Lang",
              "Where",
              "Device",
              "OS",
              "Browser",
              "First seen",
              "Last active",
              "Sessions",
              "Time in app",
              "Checks",
              "Errors",
              "Feedback",
            ].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((u) => (
            <tr key={u.id}>
              <td className={td}>
                <Link
                  href={`/admin/u/${u.id}${team ? "?team=1" : ""}`}
                  className="font-medium text-sea underline"
                >
                  {u.name}
                </Link>
                {u.internal && (
                  <span className="ms-2 text-xs text-ink-soft">team</span>
                )}
              </td>
              <td className={td}>{u.email}</td>
              <td className={`${td} whitespace-nowrap`}>
                {fmtTime(u.created_at)}
              </td>
              <td className={td}>{u.lang}</td>
              <td className={td}>
                {[u.country, u.region].filter(Boolean).join(" / ")}
              </td>
              <td className={td}>{u.device}</td>
              <td className={`${td} whitespace-nowrap`}>
                {[u.os, u.os_version].filter(Boolean).join(" ")}
              </td>
              <td className={`${td} whitespace-nowrap`}>
                {[u.browser, u.browser_version].filter(Boolean).join(" ")}
              </td>
              <td className={`${td} whitespace-nowrap`}>
                {fmtTime(u.first_seen)}
              </td>
              <td className={`${td} whitespace-nowrap`}>
                {fmtTime(u.last_active)}
              </td>
              <td className={td}>{u.sessions}</td>
              <td className={td}>{fmtDuration(u.seconds)}</td>
              <td className={td}>{u.checks}</td>
              <td
                className={`${td} ${u.errors ? "font-bold text-release" : ""}`}
              >
                {u.errors}
              </td>
              <td className={td}>{u.feedback}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Who({ e, team }: { e: EventRow; team: boolean }) {
  return e.user_id ? (
    <Link
      href={`/admin/u/${e.user_id}${team ? "?team=1" : ""}`}
      className="font-medium text-sea underline"
    >
      {e.user_name ?? "deleted user"}
    </Link>
  ) : (
    <span className="text-ink-soft">before sign-up</span>
  );
}

async function Errors({ team }: { team: boolean }) {
  const rows = await listEvents(db()!, "error", team, 500);
  if (rows.length === 0) return <p className="text-ink-soft">No errors.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line">
          <tr>
            {[
              "Time",
              "User",
              "Screen",
              "Kind",
              "Message",
              "Device",
              "App version",
            ].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((e) => {
            const d = (e.details ?? {}) as Record<string, unknown>;
            return (
              <tr key={e.id}>
                <td className={`${td} whitespace-nowrap`}>{fmtTime(e.ts)}</td>
                <td className={td}>
                  <Who e={e} team={team} />
                </td>
                <td className={td}>{e.screen}</td>
                <td className={td}>{String(d.kind ?? "")}</td>
                <td className={`${td} max-w-xl`}>
                  <p className="font-medium">{String(d.message ?? "")}</p>
                  <ErrorDetail e={e} />
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {[e.device, e.os, e.browser].filter(Boolean).join(", ")}
                </td>
                <td className={td}>{e.app_version}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

async function Feedback({ team }: { team: boolean }) {
  const rows = await listEvents(db()!, "feedback", team, 500);
  if (rows.length === 0)
    return <p className="text-ink-soft">No feedback yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line">
          <tr>
            {[
              "Time",
              "User",
              "From",
              "Who",
              "Al Dhafra",
              "Rating",
              "What went wrong?",
              "What would you add?",
            ].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((e) => {
            const d = (e.details ?? {}) as Record<string, unknown>;
            return (
              <tr key={e.id}>
                <td className={`${td} whitespace-nowrap`}>{fmtTime(e.ts)}</td>
                <td className={td}>
                  <Who e={e} team={team} />
                </td>
                <td className={td}>
                  {d.source === "first_verdict"
                    ? "after first check"
                    : "report a problem"}
                </td>
                <td className={td}>{whoText(d.who)}</td>
                <td className={td}>
                  {d.fromDhafra === true
                    ? "Yes"
                    : d.fromDhafra === false
                      ? "No"
                      : ""}
                </td>
                <td className={`${td} text-lg font-bold`}>
                  {d.rating == null ? "" : String(d.rating)}
                </td>
                <td className={`${td} max-w-sm whitespace-pre-wrap`}>
                  {String(d.wrong ?? "")}
                </td>
                <td className={`${td} max-w-sm whitespace-pre-wrap`}>
                  {String(d.add ?? "")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
