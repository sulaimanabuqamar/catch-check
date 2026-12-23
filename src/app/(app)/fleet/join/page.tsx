"use client";

// A fisherman joins their boat with the owner's invite code, and agrees to share their checks.
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { rememberBoat, useFleetMe } from "@/components/useFleetMe";
import { CheckCircle, PrimaryButton, Row, Screen, Section } from "@/components/ios";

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
    if (d.ok) {
      setMsg(t.joinDone(d.boat, d.company));
      rememberBoat({ name: d.boat, company: d.company });
    }
    else setBad(true);
  }

  async function leave() {
    await apiCall("/api/fleet/leave", { method: "POST", headers: { "content-type": "application/json", ...idHeaders() } }).catch(() => null);
    track("fleet_leave");
    rememberBoat(null);
    setLeft(true);
  }

  return (
    <Screen title={t.joinTitle} large={false} back={{ href: "/settings", label: t.settings }}>
      {me && !left && !msg && (
        <Section>
          <Row>{t.joinDone(me.name, me.company)}</Row>
          <Row tone="destructive" onClick={leave}>
            {t.joinLeave}
          </Row>
        </Section>
      )}
      {msg ? (
        <p className="mt-6 text-body font-semibold text-keep">{msg}</p>
      ) : (
        <>
          <Section header={t.fleetCode} footer={t.joinHint}>
            <div className="border-b border-line2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
                aria-label={t.fleetCode}
                dir="ltr"
                autoCapitalize="characters"
                autoComplete="off"
                className="h-14 w-full bg-transparent text-center text-title2 font-semibold tracking-[0.4em] outline-none"
              />
            </div>
          </Section>
          <Section footer={bad ? <span className="text-release">{t.joinBad}</span> : undefined}>
            <div className="flex items-start gap-3.5 text-[16px] leading-[22px]">
              <CheckCircle checked={agree} onChange={setAgree} label={t.joinConsent} />
              <p>
                <span onClick={() => setAgree(!agree)}>{t.joinConsent}</span>{" "}
                <Link href="/settings/rules#privacy" className="-m-3 inline-block p-3 underline decoration-1 underline-offset-4">
                  {t.privacy}
                </Link>
              </p>
            </div>
          </Section>
          <div className="mt-8">
            <PrimaryButton disabled={code.length !== 6 || !agree} onClick={join}>
              {t.joinButton}
            </PrimaryButton>
          </div>
        </>
      )}
    </Screen>
  );
}
