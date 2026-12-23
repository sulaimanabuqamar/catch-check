"use client";

import {
  getConsent,
  isDemo,
  setConsent,
  setDemo,
  setLang,
  clearData, getTheme, setTheme } from "@/lib/store";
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
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Row, Screen, Section, Segmented, Toggle } from "@/components/ios";
import { usePlan } from "@/components/usePlan";

export default function SettingsPage() {
  const { t, lang } = useLang();
  const { plan } = usePlan();
  const router = useRouter();
  const [ask, setAsk] = useState<"clear" | "delete" | "failed" | null>(null);
  // re-render after a switch changes a stored value
  const [, bump] = useState(0);
  const flip = (fn: () => void) => {
    fn();
    bump((n) => n + 1);
  };

  async function deleteAccount() {
    setAsk(null);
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
      router.replace("/"); // the next sign-up starts from Home, not from Settings
    } catch (e) {
      reportError("api", e, { endpoint: "/api/account" });
      setAsk("failed");
    }
  }

  return (
    <Screen title={t.settings}>
      <Section header={t.language}>
        <Segmented
          label={t.language}
          value={lang}
          onChange={(l) => {
            if (l !== lang) track("setting_change", { key: "language", value: l });
            setLang(l);
          }}
          options={[
            { value: "en" as const, label: "English", lang: "en" },
            { value: "ar" as const, label: "العربية", lang: "ar" },
          ]}
        />
      </Section>

      <Section header={t.appearance} footer={t.themeHint}>
        <Segmented
          label={t.appearance}
          value={getTheme()}
          onChange={(v) =>
            flip(() => {
              track("setting_change", { key: "appearance", value: v });
              setTheme(v);
            })
          }
          options={[
            { value: "light" as const, label: t.themeLight },
            { value: "dark" as const, label: t.themeDark },
            { value: "auto" as const, label: t.themeAuto },
          ]}
        />
      </Section>

      {PLANS_ON && (
        <Section>
          <Row
            href="/plans"
            chevron
            detail={plan ? t.tierName[plan.tier] : undefined}
            sub={plan ? t.plansLeft(plan.left, plan.allowance) : undefined}
          >
            {t.planRow}
          </Row>
        </Section>
      )}

      {FLEET_ON && (
        <Section header={t.sectionFleet}>
          <Row href="/fleet/join" chevron>
            {t.joinTitle}
          </Row>
          <Row href="/fleet" chevron>
            {t.fleetTitle}
          </Row>
        </Section>
      )}

      <Section header={t.sectionPrivacy}>
        <Row
          sub={t.demoHint}
          trailing={
            <Toggle
              on={isDemo()}
              onChange={(v) =>
                flip(() => {
                  track("setting_change", { key: "demo", value: v });
                  setDemo(v);
                })
              }
              label={t.demoMode}
            />
          }
        >
          {t.demoMode}
        </Row>
        <Row
          trailing={
            <Toggle
              on={getConsent() === true}
              onChange={(v) =>
                flip(() => {
                  track("consent_change", { key: "save_trips_on_phone", value: v });
                  setConsent(v);
                })
              }
              label={t.saveTrips}
            />
          }
        >
          {t.saveTrips}
        </Row>
        <Row
          sub={t.locSettingHint}
          trailing={
            <Toggle
              on={getLocShare() === true}
              onChange={(v) =>
                flip(() => {
                  track("map_consent", { value: v, where: "settings" });
                  setLocShare(v);
                })
              }
              label={t.locSetting}
            />
          }
        >
          {t.locSetting}
        </Row>
        <Row
          sub={t.trainHint}
          trailing={
            <Toggle
              on={getTrainShare() === true}
              onChange={(v) =>
                flip(() => {
                  track("consent_change", { key: "share_photos_for_training", value: v });
                  setTrainShare(v);
                })
              }
              label={t.trainShare}
            />
          }
        >
          {t.trainShare}
        </Row>
      </Section>

      <Section header={t.sectionAbout}>
        <Row href="/settings/rules" chevron>
          {t.rulesPrivacy}
        </Row>
        <Row href="/settings/feedback" chevron onClick={() => track("report_problem_open")}>
          {t.reportProblem}
        </Row>
      </Section>

      <Section>
        <Row tone="destructive" onClick={() => setAsk("clear")}>
          {t.clearData}
        </Row>
        <Row tone="destructive" onClick={() => setAsk("delete")}>
          {t.deleteAccount}
        </Row>
      </Section>

      <Alert
        open={ask === "clear"}
        title={t.confirmClear}
        actions={[
          { label: t.cancel, onPress: () => setAsk(null), style: "cancel" },
          {
            label: t.clearData,
            style: "destructive",
            onPress: () => {
              setAsk(null);
              track("clear_data");
              clearData();
            },
          },
        ]}
      />
      <Alert
        open={ask === "delete"}
        title={t.deleteAccount}
        message={t.confirmDeleteAccount}
        actions={[
          { label: t.cancel, onPress: () => setAsk(null), style: "cancel" },
          { label: t.deleteAccount, style: "destructive", onPress: deleteAccount },
        ]}
      />
      <Alert open={ask === "failed"} title={t.deleteFailed} actions={[{ label: t.ok, onPress: () => setAsk(null), style: "cancel" }]} />
    </Screen>
  );
}
