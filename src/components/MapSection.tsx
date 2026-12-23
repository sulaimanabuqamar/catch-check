"use client";

// "Catch map" on Home. The map library, its styles and the shared areas load only when this part comes near the
// screen, and after Home itself is up. With no signal there is one line instead of an empty box.
import { useCallback, useEffect, useRef, useState } from "react";
import { findSpecies } from "@/data/species";
import { apiCall, track } from "@/lib/track";
import { YOUNG_MIN_CHECKS, YOUNG_MIN_SHARE } from "@/lib/zones";
import { useLang } from "./useLang";
import { Row, Section, Sheet } from "./ios";
import type CatchMapType from "./CatchMap";

export type Zone = { iy: number; ix: number; test: boolean; checks: number; fish: number; flagged: number; top: { id: string; n: number }[] };
export const young = (z: Zone) => z.checks >= YOUNG_MIN_CHECKS && z.fish > 0 && z.flagged / z.fish >= YOUNG_MIN_SHARE;

type State = "wait" | "loading" | "ready" | "dead";

export default function MapSection() {
  const { t, name } = useLang();
  const box = useRef<HTMLElement>(null);
  const [state, setState] = useState<State>("wait");
  const [zones, setZones] = useState<Zone[]>([]);
  const [Map, setMap] = useState<typeof CatchMapType | null>(null);
  const [open, setOpen] = useState<Zone | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const [d, m] = await Promise.all([apiCall("/api/map", {}).then((r) => r.json()), import("./CatchMap")]);
      if (!d.ok) throw new Error("no map data");
      setZones(d.zones);
      setMap(() => m.default);
      setState("ready");
      track("map_seen", { areas: d.zones.length });
    } catch {
      setState("dead");
    }
  }, []);

  // the first time the map comes within half a screen, once the phone has nothing more urgent to do
  useEffect(() => {
    if (state !== "wait" || !box.current) return;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        idle = setTimeout(load, 300);
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(box.current);
    return () => {
      io.disconnect();
      clearTimeout(idle);
    };
  }, [state, load]);

  // signal back: try again by itself
  useEffect(() => {
    if (state !== "dead") return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [state, load]);

  // old links to /map land here
  useEffect(() => {
    if (window.location.hash !== "#map") return;
    const go = () => box.current?.scrollIntoView();
    go();
    const id = setTimeout(go, 500); // the lines above may have grown (photos left, photos waiting)
    return () => clearTimeout(id);
  }, []);

  const summary = (z: Zone) => `${t.mapChecks(z.checks)}, ${t.mapFish(z.fish)}`;
  return (
    <section ref={box} id="map" className="mt-[27px] scroll-mt-[calc(env(safe-area-inset-top)+16px)]">
      <h2 className="pb-[10px] text-[18px] font-semibold leading-[22px]">{t.mapTitle}</h2>
      {state === "dead" ? (
        <p className="text-subhead text-label2">{t.mapNoSignal}</p>
      ) : (
        <div className="relative isolate h-[250px] w-full overflow-hidden rounded-[22px] bg-fill">
          {state === "ready" && Map && (
            <>
              <Map zones={zones} label={t.mapTitle} name={summary} onOpen={setOpen} onDead={() => setState("dead")} />
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="absolute bottom-0 end-0 z-10 p-2 text-caption2 text-[#4f6f73]"
              >
                <span className="block rounded-[7px] bg-white/85 px-[5px] py-px">© OpenStreetMap</span>
              </a>
            </>
          )}
        </div>
      )}
      {state === "ready" && zones.length === 0 && <p className="pt-2 text-footnote text-label2">{t.mapEmpty}</p>}

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={t.mapTitle} done={t.done} grouped>
        {open && (
          <>
            {young(open) && <p className="pb-1 pt-2 text-body font-semibold text-release">{t.mapYoung}</p>}
            <Section footer={open.test ? <span className="text-limit">{t.mapTest}</span> : t.mapHint}>
              <Row detail={t.mapFish(open.fish)}>{t.mapChecks(open.checks)}</Row>
              <Row sub={open.top.map((x) => `${findSpecies(x.id) ? name(findSpecies(x.id)!) : x.id} ${x.n}`).join(", ")}>{t.mapMain}</Row>
              <Row>{t.mapFlagged(open.flagged, open.fish)}</Row>
            </Section>
          </>
        )}
      </Sheet>
    </section>
  );
}
