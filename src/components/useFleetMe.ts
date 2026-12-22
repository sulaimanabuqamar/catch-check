"use client";

// The boat this person joined, if any (only their own boat).
import { useEffect, useState } from "react";
import { apiCall, idHeaders } from "@/lib/track";
import { FLEET_ON } from "@/lib/plans";

export type FleetMe = { name: string; company: string } | null;

export function useFleetMe() {
  const [boat, setBoat] = useState<FleetMe | undefined>(FLEET_ON ? undefined : null);
  useEffect(() => {
    if (!FLEET_ON) return;
    let live = true;
    apiCall("/api/fleet/me", { headers: idHeaders() })
      .then((r) => r.json())
      .then((d) => live && setBoat(d.ok ? d.boat : null))
      .catch(() => live && setBoat(null));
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
