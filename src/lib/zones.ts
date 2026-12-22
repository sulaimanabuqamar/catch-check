// Catch map zones: about 5 km squares. The phone turns its position into a square number before
// anything is sent, so an exact spot never leaves the phone.
export const ZONE_DEG = 0.045; // 0.045 degrees of latitude is about 5.0 km

export function zoneOf(lat: number, lon: number) {
  const iy = Math.floor(lat / ZONE_DEG);
  const latc = (iy + 0.5) * ZONE_DEG;
  const ix = Math.floor((lon * Math.cos((latc * Math.PI) / 180)) / ZONE_DEG);
  return { iy, ix };
}

/** The square's corners, for drawing: [[south, west], [north, east]]. */
export function zoneBounds(iy: number, ix: number): [[number, number], [number, number]] {
  const lat0 = iy * ZONE_DEG;
  const k = Math.cos(((iy + 0.5) * ZONE_DEG * Math.PI) / 180);
  return [
    [lat0, (ix * ZONE_DEG) / k],
    [lat0 + ZONE_DEG, ((ix + 1) * ZONE_DEG) / k],
  ];
}

// "Young fish here": at least this many checks in the square, and at least this share of the fish flagged
// undersized, so one small fish cannot mark a whole square.
export const YOUNG_MIN_CHECKS = 5;
export const YOUNG_MIN_SHARE = 0.4;
