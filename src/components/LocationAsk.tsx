"use client";

// Asked once, after a check, as an iOS alert: share an approximate location for the catch map?
// Off unless the person says yes; changeable in Settings.
import { useState } from "react";
import { getLocShare, setLocShare } from "@/lib/location";
import { track } from "@/lib/track";
import { useLang } from "./useLang";
import { Alert } from "./ios";

export default function LocationAsk({ onYes }: { onYes: () => void }) {
  const { t } = useLang();
  const [asked, setAsked] = useState(getLocShare() !== null);
  const answer = (yes: boolean) => {
    setLocShare(yes);
    track("map_consent", { value: yes, where: "after check" });
    setAsked(true);
    if (yes) onYes();
  };
  return (
    <Alert
      open={!asked}
      title={t.locAsk}
      message={t.locAskHint}
      actions={[
        { label: t.locNo, onPress: () => answer(false), style: "cancel" },
        { label: t.locYes, onPress: () => answer(true) },
      ]}
    />
  );
}
