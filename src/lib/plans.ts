// Plans, counted in photos: a single-fish photo uses 1, a whole-catch photo uses 2.
// Allowance rule (Rayan, 22 Dec): at full use, the AI cost of a plan's photos is at most 40% of its price.
// COST_PER_PHOTO_AED is the unit price (Rayan, 22 Dec 22:46): the most expensive single-fish photo
// measured, unless half the most expensive whole-catch photo is more. All successful AI readings in
// app_events, 14-22 Dec 2026 (.cand/single-max.mjs, prices in insights.ts): 75 single-fish photos, most
// expensive AED 0.0977 (read twice; mean 0.0543); 55 whole-catch photos, most expensive AED 0.1080,
// half = 0.0540. So the unit is AED 0.0977.
export const COST_PER_PHOTO_AED = 0.0977;

// Switched on one at a time, each after the step before it was live and measured (22 Dec).
export const PLANS_ON = true;
export const FLEET_ON = true;
export const MAX_SHARE = 0.4;

/** How many of a plan's photos one check uses: a whole-catch photo uses 2 (Rayan, 22 Dec). */
export const usesFor = (kind: string) => (kind === "batch" ? 2 : 1);

export type TierId = "free" | "angler" | "fisherman" | "boat";

export type Tier = {
  id: TierId;
  priceAed: number; // a month; the boat tier is per boat
  photos: number; // a month; the boat tier is per boat
  batch: boolean; // whole-catch photos
  perBoat: boolean;
};

const allowance = (price: number) => Math.floor((MAX_SHARE * price) / COST_PER_PHOTO_AED);

export const TIERS: Tier[] = [
  { id: "free", priceAed: 0, photos: 10, batch: false, perBoat: false },
  { id: "angler", priceAed: 4.99, photos: allowance(4.99), batch: true, perBoat: false },
  { id: "fisherman", priceAed: 19.99, photos: allowance(19.99), batch: true, perBoat: false },
  { id: "boat", priceAed: 49.99, photos: allowance(49.99), batch: true, perBoat: true },
];

export const tier = (id: string | null | undefined) => TIERS.find((t) => t.id === id) ?? TIERS[0];

/** Photos a month for a plan (the boat tier multiplies by the number of boats). */
export const photosFor = (id: TierId, boats = 1) => tier(id).photos * (tier(id).perBoat ? Math.max(1, boats) : 1);

/** The calendar month in UAE time, as YYYY-MM. */
export function monthUAE(now = new Date()) {
  return new Date(now.getTime() + 4 * 3600_000).toISOString().slice(0, 7);
}
