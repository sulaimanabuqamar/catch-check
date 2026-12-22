"use client";

// Asked once, after a check, as an iOS alert: share an approximate location for the catch map?
// Off unless the person says yes; changeable in Settings.
import { useEffect, useState } from "react";
import { getLocShare, setLocShare } from "@/lib/location";
import { track } from "@/lib/track";
import { useLang } from "./useLang";
import { Alert } from "./ios";

/** `ready` and `delayMs` keep the question off the answer until the angler has seen it. */
export default function LocationAsk({ onYes, ready = true, delayMs = 0 }: { onYes: () => void; ready?: boolean; delayMs?: number }) {
  const { t } = useLang();
  const [asked, setAsked] = useState(getLocShare() !== null);
  const [late, setLate] = useState(delayMs === 0);
  useEffect(() => {
    if (!delayMs) return;
    const id = setTimeout(() => setLate(true), delayMs);
    return () => clearTimeout(id);
  }, [delayMs]);
  const answer = (yes: boolean) => {
    setLocShare(yes);
    track("map_consent", { value: yes, where: "after check" });
    setAsked(true);
    if (yes) onYes();
  };
  return (
    <Alert
      open={!asked && ready && late}
      title={t.locAsk}
      message={t.locAskHint}
      actions={[
        { label: t.locNo, onPress: () => answer(false), style: "cancel" },
        { label: t.locYes, onPress: () => answer(true) },
      ]}
    />
  );
}
