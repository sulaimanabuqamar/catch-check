// Plans, counted in photos (a whole-catch photo is one photo, however many fish are in it).
// Allowance rule (Rayan, 22 Dec): at full use, the AI cost of a plan's photos is at most 40% of its price.
// COST_PER_PHOTO_AED is the most expensive photo we measured: a 10-fish whole-catch photo on the live
// site, both AI looks, AED 0.1047 (22 Dec, .cand/batch/results-current.json; prices in insights.ts).
export const COST_PER_PHOTO_AED = 0.1047;

// Switched on one at a time, each after the step before it was live and measured (22 Dec).
export const PLANS_ON = false;
export const FLEET_ON = false;
export const MAX_SHARE = 0.4;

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
