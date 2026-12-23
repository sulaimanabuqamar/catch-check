// The catch map only takes 5 km areas that touch the sea or the coast. run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { touchesSea, zoneCentre, zoneOf } from "../src/lib/zones.ts";

const at = (lat: number, lon: number) => {
  const z = zoneOf(lat, lon);
  return touchesSea(z.iy, z.ix);
};
test("areas on land are left out", () => {
  for (const [name, lat, lon] of [["Liwa", 23.13, 53.77], ["Madinat Zayed", 23.65, 53.7], ["Ghayathi", 23.84, 52.8], ["Al Ain", 24.2, 55.75], ["10 km inland of Mirfa", 24.02, 53.45], ["Riyadh", 24.7, 46.7], ["Izmit", 40.77, 29.9], ["nowhere", 0, 0]] as const)
    assert.equal(at(lat, lon), false, name);
});
test("areas at sea and on the coast are kept", () => {
  for (const [name, lat, lon] of [["north of Abu Al Abyad", 24.367, 53.921], ["Mirfa beach", 24.12, 53.44], ["Sila", 24.03, 51.76], ["Dalma", 24.5, 52.3], ["Abu Dhabi corniche", 24.47, 54.35], ["Dubai Marina", 25.08, 55.13], ["Fujairah", 25.12, 56.35], ["open Gulf", 25.5, 53]] as const)
    assert.equal(at(lat, lon), true, name);
});
test("a circle's middle is in its own area", () => {
  for (const [iy, ix] of [[541, 1091], [542, 1093], [534, 1050]]) assert.deepEqual(zoneOf(...zoneCentre(iy, ix)), { iy, ix });
});
