// The "Insights" tab of /admin (Part 2): activity, retention, sessions, funnel, features, AI, technical.
import Link from "next/link";
import { db } from "@/lib/db";
import { insights } from "@/lib/insights";
import { fmtDuration, fmtTime } from "@/lib/admin-data";

const th = "whitespace-nowrap px-2 py-1.5 text-start font-medium text-ink-soft";
const td = "px-2 py-1.5 align-top";
const f1 = (n: number | null | undefined, d = 1) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : n.toFixed(d);
const pc = (a: number, b: number) =>
  b ? `${Math.round((a / b) * 100)}%` : "—";
const kb = (b: number | null) =>
  b === null ? "—" : `${Math.round(b / 1024)} KB`;

function Section({
  title,
  children,
  note,
}: {
  title: string;
  children: React.ReactNode;
  note?: string;
}) {
  return (
    <section className="space-y-3 border-t border-line pt-5">
      <h2 className="text-xl font-bold">{title}</h2>
      {note && <p className="text-sm text-ink-soft">{note}</p>}
      {children}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (rows.length === 0)
    return <p className="text-sm text-ink-soft">Nothing yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <thead className="border-b border-line">
          <tr>
            {head.map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={td}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Big({ n, label }: { n: React.ReactNode; label: string }) {
  return (
    <div>
      <p className="text-3xl font-bold">{n}</p>
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );
}

export default async function Insights({ team }: { team: boolean }) {
  const x = await insights(db()!, team);
  const a = x.activity;
  const q = team ? "?team=1" : "";
  const who = (id: string | null, n: string) =>
    id ? (
      <Link href={`/admin/u/${id}${q}`} className="text-sea underline">
        {n}
      </Link>
    ) : (
      n
    );

  return (
    <div className="space-y-8">
      <Section
        title="Activity"
        note="Active = did anything in the app that day (UAE time). Online now = any event in the last 75 seconds (the app sends a heartbeat every 30 s while open)."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          <Big n={a.online.length} label="online now" />
          <Big n={a.dau} label="active today" />
          <Big n={a.wau} label="active in the last 7 days" />
          <Big
            n={a.returning}
            label={`came back on another day (of ${a.totalUsers})`}
          />
          <Big
            n={pc(a.d1.kept, a.d1.eligible)}
            label={`day-1 retention (${a.d1.kept} of ${a.d1.eligible})`}
          />
          <Big
            n={pc(a.d7.kept, a.d7.eligible)}
            label={`day-7 retention (${a.d7.kept} of ${a.d7.eligible})`}
          />
          <Big n={a.inactive.length} label="inactive 1+ days" />
        </div>
        {a.online.length > 0 && (
          <p className="text-sm">
            Online now:{" "}
            {a.online.map((o, i) => (
              <span key={o.id}>
                {i ? ", " : ""}
                {who(o.id, o.name)}
              </span>
            ))}
          </p>
        )}
        <Table
          head={[
            "Day",
            "Active users",
            "New users",
            "Sessions",
            "Fish checked",
          ]}
          rows={a.days.map((d) => [
            d.day,
            d.active,
            d.new,
            d.sessions,
            d.checks,
          ])}
        />
        <h3 className="font-bold">Inactive users</h3>
        <Table
          head={["User", "Last active", "Days since"]}
          rows={a.inactive.map((u) => [
            who(u.id, u.name),
            fmtTime(u.last),
            u.days,
          ])}
        />
      </Section>

      <Section
        title="Sessions"
        note="A session ends after 30 minutes without activity."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Big n={x.sessions.count} label="sessions" />
          <Big n={fmtDuration(x.sessions.avg)} label="average length" />
          <Big n={fmtDuration(x.sessions.median)} label="median length" />
          <Big
            n={fmtDuration(x.sessions.firstCheckInSession.median)}
            label={`median time to first check in a session (${x.sessions.firstCheckInSession.n})`}
          />
          <Big
            n={fmtDuration(x.sessions.signupToFirstCheck.median)}
            label={`median sign-up to first check (${x.sessions.signupToFirstCheck.n} users)`}
          />
        </div>
        <h3 className="font-bold">Time per screen (all users)</h3>
        <p className="text-sm">
          {x.sessions.screenTime
            .map(([s, t]) => `${s} ${fmtDuration(t)}`)
            .join(", ") || "Nothing yet."}
        </p>
        <h3 className="font-bold">Latest sessions</h3>
        <Table
          head={[
            "User",
            "Start",
            "End",
            "Length",
            "Checks",
            "Screens in order",
            "Version",
          ]}
          rows={x.sessions.rows.map((s) => [
            who(s.userId, s.user),
            fmtTime(s.start),
            fmtTime(s.end),
            fmtDuration(s.seconds),
            s.checks,
            <span key="p" className="block max-w-md">
              {s.path.join(" > ")}
            </span>,
            s.version,
          ])}
        />
      </Section>

      <Section
        title="Funnel"
        note="People who reached each step at least once."
      >
        <Table
          head={[
            "Step",
            "People",
            "Of previous step",
            "Of everyone who opened",
          ]}
          rows={x.funnel.map((s, i) => [
            s.step,
            s.n,
            i ? pc(s.n, x.funnel[i - 1].n) : "",
            pc(s.n, x.funnel[0].n),
          ])}
        />
        <h3 className="font-bold">Started but not finished</h3>
        <Table
          head={["What", "Times"]}
          rows={x.abandoned.map((r) => [r.what, r.n])}
        />
      </Section>

      <Section title="Feature use">
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <h3 className="mb-1 font-bold">Tabs and camera button</h3>
            <Table
              head={["Tab", "Taps"]}
              rows={x.features.tabs.map(([k, n]) => [k, n])}
            />
          </div>
          <div>
            <h3 className="mb-1 font-bold">Actions, most to least used</h3>
            <Table
              head={["Action", "Times"]}
              rows={x.features.actions.map(([k, n]) => [k, n])}
            />
          </div>
          <div>
            <h3 className="mb-1 font-bold">Screens viewed</h3>
            <Table
              head={["Screen", "Views"]}
              rows={x.features.screens.map(([k, n]) => [k, n])}
            />
          </div>
        </div>
        <h3 className="font-bold">Per user</h3>
        <Table
          head={[
            "User",
            "Photos",
            "Checks",
            "Kept",
            "Searches",
            "Tab taps",
            "Fish opened",
            "Reports copied",
            "Feedback",
            "Settings changed",
          ]}
          rows={x.features.perUser.map((u) => [
            who(u.id, u.name),
            u.photos,
            u.checks,
            u.kept,
            u.searches,
            u.tabs,
            u.fishOpened,
            u.reports,
            u.feedback,
            u.settings,
          ])}
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-1 font-bold">Fish searches</h3>
            <Table
              head={["Typed", "Times"]}
              rows={x.features.searches.slice(0, 30).map(([k, n]) => [k, n])}
            />
          </div>
          <div>
            <h3 className="mb-1 font-bold">Searches with no result</h3>
            <Table
              head={["Typed", "Times"]}
              rows={x.features.noResult.slice(0, 30).map(([k, n]) => [k, n])}
            />
          </div>
        </div>
      </Section>

      <Section
        title="AI"
        note="Cost uses Claude Sonnet 5.5 list price ($2 per million input tokens, $10 per million output tokens) at 3.6725 AED per USD. Failed requests that were refused before reading the photo cost nothing."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          <Big n={x.ai.requests} label="requests" />
          <Big n={x.ai.ok} label="answered" />
          <Big n={x.ai.failed} label="failed" />
          <Big n={x.ai.unsure} label="flagged unsure" />
          <Big
            n={
              x.ai.avgMs === null ? "—" : `${(x.ai.avgMs / 1000).toFixed(1)} s`
            }
            label="average time"
          />
          <Big
            n={
              x.ai.p95Ms === null ? "—" : `${(x.ai.p95Ms / 1000).toFixed(1)} s`
            }
            label="95th percentile"
          />
          <Big
            n={`${x.ai.tokIn.toLocaleString("en")} / ${x.ai.tokOut.toLocaleString("en")}`}
            label="tokens in / out"
          />
          <Big
            n={`AED ${f1(x.ai.aed, 2)}`}
            label={`total (AED ${f1(x.ai.aedPerRequest, 3)} a request)`}
          />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 font-bold">Cost per user</h3>
            <Table
              head={["User", "Requests", "AED"]}
              rows={x.ai.perUser.map((u) => [
                who(u.id, u.name),
                u.requests,
                f1(u.aed, 3),
              ])}
            />
          </div>
          <div>
            <h3 className="mb-1 font-bold">Why requests failed</h3>
            <Table
              head={["Reason", "Times"]}
              rows={x.ai.errors.map(([k, n]) => [k, n])}
            />
          </div>
        </div>
        <h3 className="font-bold">
          AI length vs the angler&apos;s final length ({x.ai.edited.length}{" "}
          edited of {x.ai.lengthChecks} checks with an AI length; average change{" "}
          {f1(x.ai.meanEditCm)} cm; fish changed by the angler{" "}
          {x.ai.speciesChanged} times)
        </h3>
        <Table
          head={["Time", "User", "Fish", "AI cm", "Final cm"]}
          rows={x.ai.edited.map((r) => [
            fmtTime(r.ts),
            r.user,
            r.species,
            r.ai,
            r.final,
          ])}
        />
      </Section>

      <Section title="Technical">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Big
            n={
              x.tech.loadAvg === null ? "—" : `${Math.round(x.tech.loadAvg)} ms`
            }
            label="average page load"
          />
          <Big
            n={
              x.tech.loadP95 === null ? "—" : `${Math.round(x.tech.loadP95)} ms`
            }
            label="page load, 95th percentile"
          />
          <Big n={kb(x.tech.takenAvg)} label="average photo taken" />
          <Big n={kb(x.tech.sentAvg)} label="average photo sent to the AI" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 font-bold">API calls</h3>
            <Table
              head={[
                "Endpoint",
                "Calls",
                "Failed",
                "Failure rate",
                "Average ms",
                "95th pct ms",
              ]}
              rows={x.tech.endpoints.map((e) => [
                e.endpoint,
                e.n,
                e.fails,
                Number.isNaN(e.rate) ? "—" : `${Math.round(e.rate * 100)}%`,
                f1(e.avg, 0),
                f1(e.p95, 0),
              ])}
            />
          </div>
          <div>
            <h3 className="mb-1 font-bold">Network type</h3>
            <Table
              head={["Network", "Sessions and opens"]}
              rows={x.tech.net.map(([k, n]) => [k, n])}
            />
          </div>
        </div>
        <h3 className="font-bold">App versions</h3>
        <Table
          head={["Version (commit)", "Users", "Events", "Errors"]}
          rows={x.tech.versions.map((v) => [v.v, v.users, v.events, v.errors])}
        />
        <h3 className="font-bold">Consent and preference changes</h3>
        <Table
          head={["Time", "User", "Kind", "Setting", "New value"]}
          rows={x.tech.changes.map((c) => [
            fmtTime(c.ts),
            who(c.userId, c.user),
            c.kind,
            c.key,
            c.value,
          ])}
        />
      </Section>
    </div>
  );
}
