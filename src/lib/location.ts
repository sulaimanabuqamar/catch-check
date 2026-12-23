// Location for the catch map: off until the person says yes (asked once, after a check; Settings can
// change it). Only the number of a 5 km area leaves the phone, never the position itself.
import { apiCall, idHeaders, track } from "./track";
import { isDemo, notify } from "./store";
import { touchesSea, zoneOf } from "./zones";

export function getLocShare(): boolean | null {
  try {
    const v = localStorage.getItem("cc.loc");
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
}
export function setLocShare(on: boolean) {
  try {
    localStorage.setItem("cc.loc", on ? "1" : "0");
  } catch {}
  notify();
}

/** Adds this check to the catch map, if location sharing is on and the phone is at sea or on the coast. Never blocks or fails loudly. */
export function shareToMap(kind: "single" | "batch", fish: { species: string | null; flagged: boolean }[]) {
  if (getLocShare() !== true || isDemo() || !fish.length || typeof navigator === "undefined" || !navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const z = zoneOf(p.coords.latitude, p.coords.longitude);
      if (!touchesSea(z.iy, z.ix)) {
        track("map_share_skip", { why: "inland" });
        return;
      }
      apiCall("/api/map", {
        method: "POST",
        headers: { "content-type": "application/json", ...idHeaders() },
        body: JSON.stringify({ ...z, kind, fish }),
      }).catch(() => {});
      track("map_share", { kind, fish: fish.length });
    },
    (e) => track("map_share_fail", { code: e.code }),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 15 * 60 * 1000 },
  );
}
