"use client";

import { useEffect, useRef, useState } from "react";

type Pt = { x: number; y: number };

const STEPS = [
  "Tap the ruler at 0",
  "Tap the ruler at the mark below",
  "Tap the fish's nose",
  "Tap the end of the tail",
];

/**
 * Measure a fish on a photo taken next to a ruler.
 * The photo stays on the phone: it is drawn in the page and never uploaded.
 */
export default function PhotoMeasure({ onLength }: { onLength: (cm: number) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pts, setPts] = useState<Pt[]>([]);
  const [rulerCm, setRulerCm] = useState(10);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const [aspect, setAspect] = useState(1); // height / width of the photo
  // points are fractions of width/height; scale y so distances are in the same unit
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
  const result =
    pts.length === 4 && dist(pts[0], pts[1]) > 0
      ? Math.round((dist(pts[2], pts[3]) / dist(pts[0], pts[1])) * rulerCm * 2) / 2
      : null;

  useEffect(() => {
    if (result !== null) onLength(result);
  }, [result, onLength]);

  function onTap(e: React.MouseEvent<HTMLImageElement>) {
    if (pts.length >= 4) return;
    const r = e.currentTarget.getBoundingClientRect();
    // store as fractions of the displayed image, so resizing doesn't matter
    setPts([...pts, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }]);
  }

  return (
    <div className="space-y-2">
      <label className="block">
        <span className="sr-only">Photo of the fish next to a ruler</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-sky-700 file:px-3 file:py-2 file:text-white"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (url) URL.revokeObjectURL(url);
            setUrl(URL.createObjectURL(f));
            setPts([]);
          }}
        />
      </label>

      {url && (
        <>
          <p className="text-sm font-medium">
            {pts.length < 4 ? `Step ${pts.length + 1} of 4: ${STEPS[pts.length]}` : `Measured: ${result} cm`}
          </p>
          {pts.length === 1 && (
            <label className="flex items-center gap-2 text-sm">
              Mark at
              <input
                type="number"
                min={1}
                max={100}
                value={rulerCm}
                onChange={(e) => setRulerCm(Number(e.target.value) || 10)}
                className="w-20 rounded border px-2 py-1"
              />
              cm (further apart = more accurate)
            </label>
          )}
          <div className="relative select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imgRef} src={url} alt="Your catch" onClick={onTap}
              onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth || 1)}
              className="w-full rounded-lg"
            />
            {pts.map((p, i) => (
              <span
                key={i}
                className={`pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ${i < 2 ? "bg-amber-500" : "bg-sky-600"}`}
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              />
            ))}
          </div>
          <div className="flex gap-2 text-sm">
            <button type="button" className="rounded border px-3 py-1" onClick={() => setPts(pts.slice(0, -1))} disabled={!pts.length}>
              Undo
            </button>
            <button type="button" className="rounded border px-3 py-1" onClick={() => setPts([])}>
              Start again
            </button>
          </div>
          <p className="text-xs text-neutral-500">
            Keep the ruler flat beside the fish and the phone straight above. Your photo stays on this phone.
          </p>
        </>
      )}
    </div>
  );
}
