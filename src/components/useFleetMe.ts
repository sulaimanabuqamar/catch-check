"use client";

// The boat this person joined, if any (only their own boat).
import { useEffect, useState } from "react";
import { apiCall, idHeaders } from "@/lib/track";
import { FLEET_ON } from "@/lib/plans";

export type FleetMe = { name: string; company: string } | null;

// the last answer is kept on the phone, so a check made before the server answers (or with no signal)
// still knows the boat
const KEY = "cc.fleetMe";
function cached(): FleetMe | undefined {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? undefined : (JSON.parse(v) as FleetMe);
  } catch {
    return undefined;
  }
}

export function rememberBoat(b: FleetMe) {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {}
}

export function useFleetMe() {
  const [boat, setBoat] = useState<FleetMe | undefined>(() => (FLEET_ON ? (typeof window === "undefined" ? undefined : cached()) : null));
  useEffect(() => {
    if (!FLEET_ON) return;
    let live = true;
    apiCall("/api/fleet/me", { headers: idHeaders() })
      .then((r) => r.json())
      .then((d) => {
        if (!live || !d.ok) return;
        setBoat(d.boat);
        rememberBoat(d.boat ?? null);
      })
      .catch(() => live && setBoat((b) => b ?? null));
    return () => {
      live = false;
    };
  }, []);
  return boat;
}

/** Shares checked fish with the boat owner (the server ignores it for anyone not on a boat). */
export function shareFish(fish: Record<string, unknown>[]) {
  return apiCall("/api/fleet/check", {
    method: "POST",
    headers: { "content-type": "application/json", ...idHeaders() },
    body: JSON.stringify({ fish }),
  }).catch(() => null);
}
