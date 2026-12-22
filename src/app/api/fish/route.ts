// The cheaper pipeline. The free fish detector (/api/detect) has already found every fish; the phone cut
// each one out of the full-size photo. Two short AI looks:
//   look:  every cut-out fish (species, snout and tail) plus a small view of the whole photo (where the
//          ruler is), in one request;
//   ruler: a full-detail close-up of the ruler (two or three numbered marks).
// Lengths are then worked out here with the same maths and checks as /api/estimate and /api/batch.
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { clientIds, logEvent } from "@/lib/server-events";
import { SPECIES } from "@/data/species";
import { count, gate } from "@/lib/billing";
import { saveTrainPhoto, wantsTraining, relabelAi } from "@/lib/train-store";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);
const MAX_FISH = 12;
type Pt = { x: number; y: number };
type Box = { x0: number; y0: number; x1: number; y1: number };
type Img = { image: string; w: number; h: number };
type Crop = Img & Box; // the crop's place in the photo, as fractions

const PT = { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false };
const BOX = {
  type: "object",
  properties: { x0: { type: "number" }, y0: { type: "number" }, x1: { type: "number" }, y1: { type: "number" } },
  required: ["x0", "y0", "x1", "y1"],
  additionalProperties: false,
};
const MARK = {
  type: "object",
  properties: { label: { type: "string" }, x: { type: "number" }, y: { type: "number" }, cm: { type: "number" } },
  required: ["label", "x", "y", "cm"],
  additionalProperties: false,
};
const LOOK = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerBox: { anyOf: [BOX, { type: "null" }] },
    fish: {
      type: "array",
      items: {
        type: "object",
        properties: {
          n: { type: "integer" },
          speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
          candidates: { type: "array", items: { type: "string", enum: IDS } },
          speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
          snout: { anyOf: [PT, { type: "null" }] },
          tail: { anyOf: [PT, { type: "null" }] },
          lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
        },
        required: ["n", "speciesId", "candidates", "speciesConfidence", "snout", "tail", "lengthCm"],
        additionalProperties: false,
      },
    },
  },
  required: ["rulerVisible", "rulerBox", "fish"],
  additionalProperties: false,
};
const RULER = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
  },
  required: ["rulerVisible", "rulerNumbers", "mark1", "mark2", "markMid"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const lookPrompt = (n: number, ow: number, oh: number) => `Images 1 to ${n} are fish cut out of one photo of a catch in Abu Dhabi, in that order (each crop holds one whole fish; ignore parts of other fish at the edges). The last image is the whole photo, small (${ow}×${oh} pixels).

For each cut-out fish, give n (its number), speciesId: the matching id from this list, or null if it is none of them or you are not reasonably sure; candidates: up to 3 ids it could be, most likely first; speciesConfidence; snout: the tip of its snout or mouth and tail: the tip of its tail fin (the point furthest from the snout), both in pixels of that cut-out image (origin top-left), or null if not visible; lengthCm: your own estimate of its total length in cm, or null.
${LIST}

In the whole photo: rulerVisible: whether there is a ruler, tape measure or measuring board; rulerBox: a box around it including its printed numbers, in pixels of the small whole photo, or null.`;

const rulerPrompt = (w: number, h: number) => `This is a close-up of the ruler, tape measure or measuring board from a photo of a fish catch. The image is ${w}×${h} pixels; coordinates are absolute pixels of this image (origin top-left, x to the right, y down). rulerVisible: whether a ruler with numbers is in it. rulerNumbers: every number printed along the ruler, from left to right, exactly as printed (empty if there is none or you cannot read them). mark1 and mark2: two numbered marks you can read clearly, as far apart as possible; for each, label = the number as printed, cm = its value in centimetres (convert mm to cm, never use inches), and the point exactly on the mark's line at the ruler's edge. markMid: a third readable numbered mark between them (or null). If you cannot read the numbers with certainty, set the marks to null; never guess a number.`;

async function ask(usage: { input: number; output: number }, key: string, content: object[], schema: object, maxTokens: number, ms: number, stop?: AbortSignal) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: stop ? AbortSignal.any([AbortSignal.timeout(ms), stop]) : AbortSignal.timeout(ms),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) throw new Error(`model ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
  const data = await res.json();
  usage.input += Number(data.usage?.input_tokens) || 0;
  usage.output += Number(data.usage?.output_tokens) || 0;
  return JSON.parse(data.content?.find((b: { type: string }) => b.type === "text")?.text);
}

const img = (i: Img) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: i.image } });
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const okImg = (i: unknown): i is Img => {
  const x = i as Img;
  return Boolean(x) && typeof x.image === "string" && x.image.length >= 100 && x.image.length <= 1_500_000 && x.w > 0 && x.h > 0;
};
const okBox = (b: unknown): b is Box => {
  const x = b as Box;
  return Boolean(x) && [x.x0, x.y0, x.x1, x.y1].every((v) => typeof v === "number" && v >= 0 && v <= 1) && x.x1 > x.x0 && x.y1 > x.y0;
};

type LookFish = {
  speciesId: string | null;
  candidates: string[];
  confidence: "high" | "medium" | "low";
  box: Box; // the detector's box, fractions of the photo
  snout: Pt | null; // fractions of the photo
  tail: Pt | null;
  modelLengthCm: number | null;
};

// The ruler's scale in photo pixels, with the same checks as /api/estimate: the middle mark sits where its
// number says, the labels are among the printed numbers, and no hidden tens digit.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function scale(r: any, z: Crop, W: number, H: number) {
  const map = (m: { x: number; y: number }) => ({ x: (z.x0 + (m.x / z.w) * (z.x1 - z.x0)) * W, y: (z.y0 + (m.y / z.h) * (z.y1 - z.y0)) * H });
  const m1 = r?.mark1, m2 = r?.mark2, mm = r?.markMid;
  if (!m1 || !m2 || Math.abs(m2.cm - m1.cm) < 1) return { pxPerCm: null as number | null, ok: false, a: null as Pt | null, b: null as Pt | null, cm: 0 };
  const a = map(m1), b = map(m2);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 10) return { pxPerCm: null, ok: false, a: null, b: null, cm: 0 };
  let ok = true;
  if (mm) {
    const c = map(mm);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy);
    ok = Math.abs(t - (mm.cm - m1.cm) / (m2.cm - m1.cm)) < 0.08;
  }
  const nums: number[] = (r.rulerNumbers ?? []).map((x: string) => parseFloat(String(x).replace(",", "."))).filter((x: number) => Number.isFinite(x));
  if (ok && nums.length >= 3) {
    const has = (l: string) => nums.includes(parseFloat(l));
    if (!has(m1.label) || !has(m2.label)) ok = false;
    for (let i = 1; i < nums.length && ok; i++) {
      const p = nums[i - 1], q = nums[i];
      if (Number.isInteger(p) && Number.isInteger(q) && q - p >= 10 && q % 10 === (p + 1) % 10) ok = false;
    }
  }
  return { pxPerCm: d / Math.abs(m2.cm - m1.cm), ok, a: { x: a.x / W, y: a.y / H }, b: { x: b.x / W, y: b.y / H }, cm: Math.abs(m2.cm - m1.cm) };
}

function lengths(fish: LookFish[], s: ReturnType<typeof scale>, W: number, H: number) {
  return fish.map((f) => {
    let lengthCm: number | null = null;
    let method: "points" | "estimate" | null = null;
    if (s.pxPerCm && f.snout && f.tail) {
      const v = Math.hypot((f.snout.x - f.tail.x) * W, (f.snout.y - f.tail.y) * H) / s.pxPerCm;
      if (v > 3 && v < 400) {
        lengthCm = Math.round(v * 2) / 2;
        method = "points";
      }
    }
    const own = f.modelLengthCm;
    if (lengthCm === null && own !== null) {
      lengthCm = Math.round(own * 2) / 2;
      method = "estimate";
    }
    const unsure =
      lengthCm === null ||
      lengthCm < 8 ||
      !s.ok ||
      method === "estimate" ||
      (method === "points" && own !== null && Math.abs(own - lengthCm) / Math.max(own, lengthCm) > 0.2);
    return { ...f, lengthCm, method, unsure };
  });
}

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const kind: "single" | "batch" = body?.kind === "batch" ? "batch" : "single";
  const W = Number(body?.width), H = Number(body?.height);
  if (!(W > 0) || !(H > 0)) return NextResponse.json({ ok: false }, { status: 400 });
  const ids = clientIds(req);
  const usage = { input: 0, output: 0 };
  const t0 = Date.now();
  const step: "look" | "ruler" = body?.step === "ruler" ? "ruler" : "look";
  const record = (details: Record<string, unknown>) => {
    const sql = db();
    if (!sql) return;
    after(() =>
      logEvent(sql, {
        ...ids,
        name: "ai_request",
        screen: ids.screen ?? kind,
        details: { ...details, kind: `fish-${step}`, photo: kind, ms: Date.now() - t0, tries: 1, inputTokens: usage.input, outputTokens: usage.output, model: MODEL, upload: body?.upload === true },
      }).catch(() => {}),
    );
  };

  if (step === "look") {
    const crops: Crop[] = Array.isArray(body.crops) ? body.crops.slice(0, MAX_FISH + 1) : [];
    const ov = body.overview;
    if (!crops.length || crops.length > MAX_FISH || !crops.every((c) => okImg(c) && okBox(c)) || !okImg(ov))
      return NextResponse.json({ ok: false }, { status: 400 });
    // the plan's photos, checked while the AI reads (a whole catch uses 2)
    const stop = new AbortController();
    const gateP = gate(db(), req, ids, kind).catch(() => ({ ok: true as const, plan: null }));
    gateP.then((x) => !x.ok && stop.abort());
    try {
      const content: object[] = [];
      crops.forEach((c, i) => content.push({ type: "text", text: `Image ${i + 1} (cut-out fish ${i + 1}, ${c.w}×${c.h} pixels):` }, img(c)));
      content.push({ type: "text", text: `Last image: the whole photo, small.` }, img(ov), { type: "text", text: lookPrompt(crops.length, ov.w, ov.h) });
      const out = await ask(usage, key, content, LOOK, 4000, 22_000, stop.signal);
      const g = await gateP;
      if (!g.ok) return NextResponse.json({ ok: false, reason: g.reason, plan: g.plan }, { status: 402 });
      const fish: LookFish[] = crops.map((c, i) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const f = (out.fish ?? []).find((x: any) => x.n === i + 1) ?? {};
        const map = (p: Pt | null) => (p ? { x: clamp01(c.x0 + (Math.min(Math.max(p.x, 0), c.w) / c.w) * (c.x1 - c.x0)), y: clamp01(c.y0 + (Math.min(Math.max(p.y, 0), c.h) / c.h) * (c.y1 - c.y0)) } : null);
        const speciesId = IDS.includes(f.speciesId) ? f.speciesId : null;
        return {
          speciesId,
          candidates: [...new Set<string>((f.candidates ?? []).filter((x: string) => IDS.includes(x) && x !== speciesId))].slice(0, 3),
          confidence: f.speciesConfidence ?? "low",
          box: body.boxes?.[i] && okBox(body.boxes[i]) ? body.boxes[i] : { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 },
          snout: map(f.snout ?? null),
          tail: map(f.tail ?? null),
          modelLengthCm: typeof f.lengthCm === "number" && f.lengthCm > 3 && f.lengthCm < 400 ? f.lengthCm : null,
        };
      });
      const rb = out.rulerBox;
      const rulerBox =
        rb && out.rulerVisible
          ? { x0: clamp01(Math.min(rb.x0, rb.x1) / ov.w), y0: clamp01(Math.min(rb.y0, rb.y1) / ov.h), x1: clamp01(Math.max(rb.x0, rb.x1) / ov.w), y1: clamp01(Math.max(rb.y0, rb.y1) / ov.h) }
          : null;
      record({ ok: true, fish: fish.length, ruler: Boolean(rulerBox) });
      const sql = db();
      if (sql) after(() => count(sql, g.plan, ids, kind).catch(() => {}));
      // shared for training (Settings): the small whole photo with every fish found
      let trainId: string | null = null;
      if (sql && wantsTraining(req)) {
        trainId = crypto.randomUUID();
        const id = trainId;
        after(() => saveTrainPhoto(sql, { id, ids, kind, image: ov.image, width: ov.w, height: ov.h, ai: { fish: fish.map(({ speciesId, candidates, box }) => ({ speciesId, candidates, box })) } }).catch(() => {}));
      }
      // no ruler found: lengths are the AI's own estimates (marked unsure), as in the other pipelines
      const done = rulerBox ? null : lengths(fish, scale(null, { image: "", w: 1, h: 1, x0: 0, y0: 0, x1: 1, y1: 1 }, W, H), W, H);
      return NextResponse.json({ ok: true, fish, rulerBox, result: done && { rulerVisible: false, rulerOk: false, fish: done, scale: null }, trainId });
    } catch (e) {
      const g = await gateP;
      if (!g.ok) return NextResponse.json({ ok: false, reason: g.reason, plan: g.plan }, { status: 402 });
      record({ ok: false, error: e instanceof Error ? e.message.slice(0, 400) : "model error" });
      return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
    }
  }

  // step "ruler": read the close-up, then measure every fish
  const z: Crop = body.zoom;
  const fish: LookFish[] = Array.isArray(body.fish) ? body.fish.slice(0, MAX_FISH) : [];
  if (!okImg(z) || !okBox(z) || !fish.length) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const r = await ask(usage, key, [img(z), { type: "text", text: rulerPrompt(z.w, z.h) }], RULER, 1500, 20_000);
    const s = scale(r, z, W, H);
    const measured = lengths(fish, s, W, H);
    record({ ok: true, fish: measured.length, rulerOk: s.ok });
    const sql = db();
    if (sql && typeof body.trainId === "string") {
      const id = body.trainId;
      after(() => relabelAi(sql, id, ids.deviceId, { fish: measured.map(({ speciesId, candidates, box, lengthCm, unsure }) => ({ speciesId, candidates, box, lengthCm, unsure })) }).catch(() => {}));
    }
    return NextResponse.json({
      ok: true,
      rulerVisible: Boolean(r.rulerVisible),
      rulerOk: s.ok,
      fish: measured,
      scale: s.a && s.b ? { a: s.a, b: s.b, cm: s.cm } : null,
    });
  } catch (e) {
    record({ ok: false, error: e instanceof Error ? e.message.slice(0, 400) : "model error" });
    return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
  }
}
