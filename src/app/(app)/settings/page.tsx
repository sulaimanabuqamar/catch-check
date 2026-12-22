"use client";

import Link from "next/link";
import {
  getConsent,
  isDemo,
  setConsent,
  setDemo,
  setLang,
  clearData,
} from "@/lib/store";
import {
  apiCall,
  deviceId,
  getUid,
  reportError,
  setUid,
  track,
  flush,
  getTrainShare,
  setTrainShare,
} from "@/lib/track";
import { useLang } from "@/components/useLang";
import { FLEET_ON, PLANS_ON } from "@/lib/plans";
import { getLocShare, setLocShare } from "@/lib/location";

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-sea" : "bg-line"}`}
    >
      <span
        className="absolute top-1 h-6 w-6 rounded-full bg-white transition-all"
        style={{ insetInlineStart: on ? 28 : 4 }}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { t, lang } = useLang();
  const row = "flex min-h-16 items-center justify-between gap-4 py-3";
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.settings}</h1>

      <section>
        <p className="mb-3 font-medium">{t.language}</p>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-line/60 p-1">
          {(["en", "ar"] as const).map((l) => (
            <button
              key={l}
              lang={l}
              onClick={() => {
                if (l !== lang)
                  track("setting_change", { key: "language", value: l });
                setLang(l);
              }}
              className={`h-12 rounded-xl text-lg font-medium ${lang === l ? "bg-ink text-white" : ""}`}
            >
              {l === "en" ? "English" : "العربية"}
            </button>
          ))}
        </div>
      </section>

      <section className="divide-y divide-line border-y border-line">
        <div className={row}>
          <div>
            <p className="font-medium">{t.demoMode}</p>
            <p className="text-sm text-ink-soft">{t.demoHint}</p>
          </div>
          <Toggle
            on={isDemo()}
            onChange={(v) => {
              track("setting_change", { key: "demo", value: v });
              setDemo(v);
            }}
            label={t.demoMode}
          />
        </div>
        <div className={row}>
          <p className="font-medium">{t.saveTrips}</p>
          <Toggle
            on={getConsent() === true}
            onChange={(v) => {
              track("consent_change", { key: "save_trips_on_phone", value: v });
              setConsent(v);
            }}
            label={t.saveTrips}
          />
        </div>
        <div className={row}>
          <div>
            <p className="font-medium">{t.locSetting}</p>
            <p className="text-sm text-ink-soft">{t.locSettingHint}</p>
          </div>
          <Toggle
            on={getLocShare() === true}
            onChange={(v) => {
              track("map_consent", { value: v, where: "settings" });
              setLocShare(v);
            }}
            label={t.locSetting}
          />
        </div>
        <div className={row}>
          <div>
            <p className="font-medium">{t.trainShare}</p>
            <p className="text-sm text-ink-soft">{t.trainHint}</p>
          </div>
          <Toggle
            on={getTrainShare() === true}
            onChange={(v) => {
              track("consent_change", { key: "share_photos_for_training", value: v });
              setTrainShare(v);
            }}
            label={t.trainShare}
          />
        </div>
        {PLANS_ON && (
          <Link href="/plans" className={row}>
            <span className="font-medium text-sea underline">{t.plansTitle}</span>
          </Link>
        )}
        {FLEET_ON && (
          <Link href="/fleet/join" className={row}>
            <span className="font-medium text-sea underline">{t.joinTitle}</span>
          </Link>
        )}
        {FLEET_ON && (
          <Link href="/fleet" className={row}>
            <span className="font-medium text-sea underline">{t.fleetTitle}</span>
          </Link>
        )}
        <Link href="/settings/rules" className={row}>
          <span className="font-medium text-sea underline">
            {t.rulesPrivacy}
          </span>
        </Link>
        <Link
          href="/settings/feedback"
          className={row}
          onClick={() => track("report_problem_open")}
        >
          <span className="font-medium text-sea underline">
            {t.reportProblem}
          </span>
        </Link>
      </section>

      <button
        onClick={() => {
          if (window.confirm(t.confirmClear)) {
            track("clear_data");
            clearData();
          }
        }}
        className="h-14 w-full rounded-2xl border-2 border-release/40 font-medium text-release"
      >
        {t.clearData}
      </button>

      <button
        onClick={async () => {
          if (!window.confirm(t.confirmDeleteAccount)) return;
          flush();
          try {
            const r = await apiCall("/api/account", {
              method: "DELETE",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ uid: getUid(), did: deviceId() }),
            });
            if (!r.ok) throw new Error(`delete account ${r.status}`);
            clearData();
            setUid(null);
          } catch (e) {
            reportError("api", e, { endpoint: "/api/account" });
            window.alert(t.deleteFailed);
          }
        }}
        className="h-12 w-full text-center font-medium text-release underline"
      >
        {t.deleteAccount}
      </button>
    </div>
  );
}
