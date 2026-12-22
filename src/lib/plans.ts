// Plans, counted in photos: a single-fish photo uses 1, a whole-catch photo uses 2.
// Allowance rule (Rayan, 22 Dec): at full use, the AI cost of a plan's photos is at most 40% of its price.
// COST_PER_PHOTO_AED is the most one counted photo cost on the live pipeline in the 22 Dec A/B test
// (.cand/ab-full.json, prices in insights.ts): a single-fish photo read twice, AED 0.0977. A whole-catch
// photo cost at most AED 0.1052 and uses 2, so AED 0.0526 a counted photo.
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
