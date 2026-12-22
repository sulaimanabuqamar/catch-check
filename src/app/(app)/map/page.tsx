"use client";

// Catch map: OpenStreetMap tiles through Leaflet (free, attributed), ~5 km squares only, nothing from the
// last 24 hours, no names or accounts. Squares with many undersized fish say "Young fish here".
// Team test checks are drawn dashed and labelled as tests. Tap a square for its details.
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { findSpecies } from "@/data/species";
import { apiCall, setScreen, track } from "@/lib/track";
import { YOUNG_MIN_CHECKS, YOUNG_MIN_SHARE, zoneBounds } from "@/lib/zones";
import { useLang } from "@/components/useLang";

type Zone = { iy: number; ix: number; test: boolean; checks: number; fish: number; flagged: number; top: { id: string; n: number }[] };
const young = (z: Zone) => z.checks >= YOUNG_MIN_CHECKS && z.fish > 0 && z.flagged / z.fish >= YOUNG_MIN_SHARE;

export default function MapPage() {
  const { t, name } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [zones, setZones] = useState<Zone[] | null>(null);
  const [open, setOpen] = useState<Zone | null>(null);

  useEffect(() => setScreen("map"), []);
  useEffect(() => {
    let live = true;
    apiCall("/api/map", {})
      .then((r) => r.json())
      .then((d) => live && setZones(d.ok ? d.zones : []))
      .catch(() => live && setZones([]));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!zones || !box.current) return;
    let map: import("leaflet").Map | null = null;
    let gone = false;
    import("leaflet").then((L) => {
      if (gone || !box.current) return;
      map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([24.1, 52.6], 8); // Al Dhafra
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 14,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const all: [number, number][] = [];
      for (const z of zones) {
        const b = zoneBounds(z.iy, z.ix);
        all.push(...b);
        const color = young(z) ? "#c8402f" : "#1f7a80";
        L.rectangle(b, { color, weight: 2, fillOpacity: 0.35, dashArray: z.test ? "6 6" : undefined })
          .addTo(map!)
          .on("click", () => {
            setOpen(z);
            track("map_zone_open", { young: young(z), test: z.test });
          });
      }
      if (all.length) map.fitBounds(all, { padding: [24, 24], maxZoom: 11 });
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, [zones]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t.mapTitle}</h1>
      <p className="text-ink-soft">{t.mapHint}</p>
      <div ref={box} className="h-[52vh] w-full overflow-hidden rounded-3xl bg-line" />
      {zones && zones.length === 0 && <p className="text-ink-soft">{t.mapEmpty}</p>}
      {open && (
        <div className="space-y-1 rounded-2xl bg-white p-4">
          {young(open) && <p className="font-bold text-release">{t.mapYoung}</p>}
          <p className="font-bold">
            {t.mapChecks(open.checks)}, {t.mapFish(open.fish)}
          </p>
          <p>
            {t.mapMain}: {open.top.map((x) => `${findSpecies(x.id) ? name(findSpecies(x.id)!) : x.id} ${x.n}`).join(", ")}
          </p>
          <p className="text-ink-soft">{t.mapFlagged(open.flagged, open.fish)}</p>
          {open.test && <p className="text-sm font-medium text-limit">{t.mapTest}</p>}
        </div>
      )}
    </div>
  );
}
