"use client";

// The catch map on Home: OpenStreetMap tiles, one circle about 5 km across for each shared area, nothing from the last
// 24 hours, no names or accounts. Teal circles; red where many young fish are caught. Tap one for its details.
// Drawn with the Leaflet library (BSD-2). Loaded only when the map comes near the screen (see MapSection).
// One finger scrolls the page past the map; two fingers move and zoom it.
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import * as L from "leaflet";
import { track } from "@/lib/track";
import { CIRCLE_M, zoneCentre } from "@/lib/zones";
import { young, type Zone } from "./MapSection";

const TEAL = "#1f7a80";
const RED = "#c8402f";
// The Al Dhafra coast, from Sila to the edge of Abu Dhabi: what the map opens on when nobody has shared a check there.
const COAST: [[number, number], [number, number]] = [[23.75, 51.75], [24.85, 54.25]];
/** How far from a circle's middle a tap still counts, in points. */
const TAP = 28;

export default function CatchMap({ zones, label, name, onOpen, onDead }: { zones: Zone[]; label: string; name: (z: Zone) => string; onOpen: (z: Zone) => void; onDead: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const call = useRef({ onOpen, onDead, name });
  useEffect(() => {
    call.current = { onOpen, onDead, name };
  });

  useEffect(() => {
    if (!box.current) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const map = L.map(box.current, {
      zoomControl: false,
      attributionControl: false,
      dragging: !touch,
      scrollWheelZoom: false,
      zoomSnap: 0,
      minZoom: 6,
      maxZoom: 13,
    });
    const at = zones.map((z) => ({ z, c: zoneCentre(z.iy, z.ix) }));
    const here = at.filter(({ c }) => c[0] > COAST[0][0] && c[0] < COAST[1][0] && c[1] > COAST[0][1] && c[1] < COAST[1][1]);
    if (here.length) {
      const lat = here.map(({ c }) => c[0]), lon = here.map(({ c }) => c[1]);
      // room around the circles, most of it to the south and west, where the shore is
      map.fitBounds([[Math.min(...lat) - 0.31, Math.min(...lon) - 0.35], [Math.max(...lat) + 0.11, Math.max(...lon) + 0.24]]);
    } else map.fitBounds(COAST);

    // no tile at all and an error: there is no signal, so the box makes way for one line
    let drawn = 0;
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 14 }).addTo(map);
    tiles.on("tileload", () => drawn++);
    tiles.on("tileerror", () => !drawn && call.current.onDead());

    for (const { z, c } of at) {
      const color = young(z) ? RED : TEAL;
      const circle = L.circle(c, { radius: CIRCLE_M, color, weight: 2, fillColor: color, fillOpacity: 0.4 }).addTo(map);
      const el = circle.getElement();
      el?.setAttribute("tabindex", "0");
      el?.setAttribute("role", "button");
      el?.setAttribute("aria-label", call.current.name(z));
      el?.addEventListener("keydown", (e) => {
        const k = (e as KeyboardEvent).key;
        if (k !== "Enter" && k !== " ") return;
        e.preventDefault();
        call.current.onOpen(z);
      });
    }
    // a tap opens the nearest circle, so a small one is as easy to hit as a button
    map.on("click", (e) => {
      const p = map.latLngToContainerPoint(e.latlng);
      let best: Zone | null = null, d = Infinity;
      for (const { z, c } of at) {
        const q = map.latLngToContainerPoint(c);
        const edge = Math.abs(map.latLngToContainerPoint([c[0] + CIRCLE_M / 111200, c[1]]).y - q.y);
        const far = q.distanceTo(p);
        if (far < Math.max(TAP, edge) && far < d) {
          best = z;
          d = far;
        }
      }
      if (!best) return;
      track("map_zone_open", { young: young(best), test: best.test });
      call.current.onOpen(best);
    });
    return () => {
      map.remove();
    };
  }, [zones]);

  return <div ref={box} role="group" aria-label={label} className="absolute inset-0 z-0" />;
}
