"use client";

// A fisherman joins their boat with the owner's invite code, and agrees to share their checks.
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { useFleetMe } from "@/components/useFleetMe";

export default function JoinPage() {
  const { t } = useLang();
  const me = useFleetMe();
  const [code, setCode] = useState("");
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [left, setLeft] = useState(false);
  useEffect(() => setScreen("fleet:join"), []);

  async function join() {
    setBad(false);
    const r = await apiCall("/api/fleet/join", {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify({ code, consent: agree, consentText: t.joinConsent }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    track("fleet_join", { ok: Boolean(d.ok) });
    if (d.ok) setMsg(t.joinDone(d.boat, d.company));
    else setBad(true);
  }

  async function leave() {
    await apiCall("/api/fleet/leave", { method: "POST", headers: { "content-type": "application/json", ...idHeaders() } }).catch(() => null);
    track("fleet_leave");
    setLeft(true);
  }

  return (
    <div className="space-y-5">
      <Link href="/settings" className="text-sea underline">
        {t.settings}
      </Link>
      <h1 className="text-2xl font-bold">{t.joinTitle}</h1>
      {me && !left && !msg && (
        <div className="space-y-3">
          <p className="text-lg font-bold">{t.joinDone(me.name, me.company)}</p>
          <button onClick={leave} className="h-12 w-full rounded-2xl border-2 border-release/40 font-medium text-release">
            {t.joinLeave}
          </button>
        </div>
      )}
      {msg ? (
        <p className="text-lg font-bold text-keep">{msg}</p>
      ) : (
        <>
          <p className="text-lg text-ink-soft">{t.joinHint}</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
            aria-label={t.fleetCode}
            dir="ltr"
            autoCapitalize="characters"
            className="h-16 w-full rounded-2xl border-2 border-line bg-white px-4 text-center font-mono text-2xl tracking-[0.4em]"
          />
          <label className="flex gap-3">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-6 w-6 shrink-0" />
            <span>{t.joinConsent}</span>
          </label>
          {bad && <p className="font-bold text-release">{t.joinBad}</p>}
          <button
            disabled={code.length !== 6 || !agree}
            onClick={join}
            className="h-14 w-full rounded-2xl bg-sea text-lg font-bold text-white disabled:opacity-50"
          >
            {t.joinButton}
          </button>
        </>
      )}
    </div>
  );
}
