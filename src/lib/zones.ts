// Catch map areas, about 5 km across. The phone turns its position into an area number before anything is sent,
// so an exact spot never leaves the phone. On the map each area is drawn as a circle.
import { FIRST_IY, SEA_AREAS } from "../data/sea-areas";

export const ZONE_DEG = 0.045; // 0.045 degrees of latitude is about 5.0 km

export function zoneOf(lat: number, lon: number) {
  const iy = Math.floor(lat / ZONE_DEG);
  const latc = (iy + 0.5) * ZONE_DEG;
  const ix = Math.floor((lon * Math.cos((latc * Math.PI) / 180)) / ZONE_DEG);
  return { iy, ix };
}

/** The middle of the area, for drawing its circle. */
export function zoneCentre(iy: number, ix: number): [number, number] {
  const lat = (iy + 0.5) * ZONE_DEG;
  return [lat, ((ix + 0.5) * ZONE_DEG) / Math.cos((lat * Math.PI) / 180)];
}
export const CIRCLE_M = 2500;

/** True when the area touches the sea or the coast. Anything else is never saved or shown. */
export function touchesSea(iy: number, ix: number) {
  const row = SEA_AREAS[iy - FIRST_IY];
  if (!row) return false;
  for (let i = 0; i < row.length; i += 2) if (ix >= row[i] && ix <= row[i + 1]) return true;
  return false;
}

// "Young fish here": at least this many checks in the area, and at least this share of the fish flagged
// undersized, so one small fish cannot mark a whole area.
export const YOUNG_MIN_CHECKS = 5;
export const YOUNG_MIN_SHARE = 0.4;
