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
import { Row, Screen, Section, Sheet } from "@/components/ios";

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
    }).catch(() => {}); // no signal: the map itself needs the internet
    return () => {
      gone = true;
      map?.remove();
    };
  }, [zones]);

  return (
    <Screen title={t.mapTitle} large={false} back={{ href: "/", label: t.home }}>
      <p className="mt-2 text-subhead text-label2">{t.mapHint}</p>
      <div ref={box} className="relative z-0 mt-3 h-[60dvh] w-full overflow-hidden rounded-[22px] bg-fill" />
      {zones && zones.length === 0 && <p className="mt-3 text-footnote text-label2">{t.mapEmpty}</p>}
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={t.mapTitle} done={t.done} grouped>
        {open && (
          <>
            {young(open) && <p className="pb-1 pt-2 text-body font-semibold text-release">{t.mapYoung}</p>}
            <Section footer={open.test ? <span className="text-limit">{t.mapTest}</span> : undefined}>
              <Row detail={t.mapFish(open.fish)}>{t.mapChecks(open.checks)}</Row>
              <Row sub={open.top.map((x) => `${findSpecies(x.id) ? name(findSpecies(x.id)!) : x.id} ${x.n}`).join(", ")}>{t.mapMain}</Row>
              <Row>{t.mapFlagged(open.flagged, open.fish)}</Row>
            </Section>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
