import { fmtTime, type EventRow } from "@/lib/admin-data";

export function LoginForm({ failed }: { failed: boolean }) {
  return (
    <form
      method="post"
      action="/api/admin/login"
      className="mx-auto mt-24 max-w-sm space-y-4"
    >
      <h1 className="text-2xl font-bold">Catch Check admin</h1>
      <label className="block">
        <span className="mb-1 block font-medium">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-xl border-2 border-line bg-white px-3 text-lg"
        />
      </label>
      {failed && <p className="font-medium text-release">Wrong password.</p>}
      <button className="h-12 w-full rounded-xl bg-ink font-bold text-white">
        Sign in
      </button>
    </form>
  );
}

export function ErrorDetail({ e }: { e: EventRow }) {
  const d = (e.details ?? {}) as Record<string, unknown>;
  const last = Array.isArray(d.last)
    ? (d.last as { ts: string; screen: string; name: string; d?: string }[])
    : [];
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-sea">
        Stack and the {last.length} actions before it
      </summary>
      <ol className="mt-2 list-decimal space-y-0.5 ps-5 text-xs">
        {last.map((a, i) => (
          <li key={i}>
            {fmtTime(a.ts)}, {a.screen}: {a.name}
            {a.d ? ` (${a.d})` : ""}
          </li>
        ))}
      </ol>
      {typeof d.stack === "string" && (
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap bg-foam p-2 text-xs">
          {d.stack}
        </pre>
      )}
      <p className="mt-1 text-xs text-ink-soft">
        {d.endpoint ? `Endpoint ${String(d.endpoint)}. ` : ""}
        {d.status ? `HTTP ${String(d.status)}. ` : ""}
        {typeof d.ua === "string" ? d.ua : ""}
      </p>
    </details>
  );
}
