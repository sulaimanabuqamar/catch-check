// Guesses the species and total length of a fish from one photo taken next to a ruler.
// Claude points at two ruler marks and at the snout and tail tip; this code does the
// measurement maths. The photo is sent once to Anthropic's Claude API and is not stored.
import { NextResponse } from "next/server";
import { SPECIES } from "@/data/species";
import { claudeSize } from "@/lib/resize";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);

const PT = { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false };
const MARK = {
  type: "object",
  properties: { label: { type: "string" }, x: { type: "number" }, y: { type: "number" }, cm: { type: "number" } },
  required: ["label", "x", "y", "cm"],
  additionalProperties: false,
};
const SCHEMA = {
  type: "object",
  properties: {
    speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
    speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    snout: { anyOf: [PT, { type: "null" }] },
    tail: { anyOf: [PT, { type: "null" }] },
    lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
  },
  required: ["speciesId", "speciesConfidence", "rulerVisible", "rulerNumbers", "mark1", "mark2", "markMid", "snout", "tail", "lengthCm"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const prompt = (w: number, h: number) => `A recreational angler in Abu Dhabi photographed a fish, usually next to a ruler, tape measure or measuring board. The image is ${w}×${h} pixels.

1. Species: pick the matching id from this list, or null if it is none of them or you are not reasonably sure.
${LIST}

2. rulerNumbers: every number printed along the ruler or scale, from left to right, exactly as printed (an empty list if there is none). Look closely: a tick line can run through a two-digit number.

3. Points, in absolute pixel coordinates of this ${w}×${h} image (origin top-left, x to the right, y down):
- mark1 and mark2: two numbered marks on the ruler or scale that you can read clearly, as far apart as possible. For each: label = the number printed at that mark, as it appears in rulerNumbers, cm = its value in centimetres (convert mm to cm; use the centimetre scale, never inches). Put each point exactly on the mark's line, at the ruler's edge.
- markMid: a third numbered mark between mark1 and mark2, same fields. Read all three labels from left to right before answering: their values must rise or fall evenly along the ruler.
  A printed scale bar labelled with a length (for example "10 cm") counts as a scale: use its two ends as mark1 and mark2 and set markMid to null.
- snout: the tip of the fish's snout or mouth.
- tail: the tip of the tail fin, the point furthest from the snout.
If there is no ruler or scale with readable marks, set rulerVisible false and mark1, mark2, markMid to null. If the fish's ends are not visible, set snout and tail to null.

4. lengthCm: your own estimate of the fish's total length in cm from the scale, or null if there is no scale. Never guess a length without a scale.`;

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });

  // Only this app's own pages may call this (it costs money per photo).
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });

  let body: { image?: unknown; width?: unknown; height?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const { image } = body;
  const width = Number(body.width);
  const height = Number(body.height);
  if (typeof image !== "string" || image.length < 100 || image.length > 3_500_000 || !(width > 0) || !(height > 0)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // the size Claude actually sees (equal to width × height when the app pre-resized)
  const [w, h] = claudeSize(width, height);

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(28_000),
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
              { type: "text", text: prompt(w, h) },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return NextResponse.json({ ok: false, reason: `model ${res.status}` }, { status: 502 });
    const data = await res.json();
    const out = JSON.parse(data.content?.find((b: { type: string }) => b.type === "text")?.text);

    const speciesId = IDS.includes(out.speciesId) ? out.speciesId : null;
    const rel = (p: { x: number; y: number } | null) => (p ? { x: clamp(p.x, w) / w, y: clamp(p.y, h) / h } : null);
    const a = rel(out.mark1);
    const b = rel(out.mark2);
    const snout = rel(out.snout);
    const tail = rel(out.tail);
    const rulerCm = out.mark1 && out.mark2 ? Math.abs(out.mark2.cm - out.mark1.cm) : 0;
    // Third mark: its position along mark1→mark2 must match its value. A misread label breaks this.
    const m = rel(out.markMid);
    let ruleOk = true;
    if (a && b && m && out.mark1 && out.mark2 && out.markMid && out.mark2.cm !== out.mark1.cm) {
      const dx = (b.x - a.x) * w, dy = (b.y - a.y) * h;
      const t = (((m.x - a.x) * w) * dx + ((m.y - a.y) * h) * dy) / (dx * dx + dy * dy);
      const want = (out.markMid.cm - out.mark1.cm) / (out.mark2.cm - out.mark1.cm);
      ruleOk = Math.abs(t - want) < 0.08;
    }
    // The two marks' labels must be in the list of printed numbers, and the gap between them
    // in that list must match their difference in value.
    const nums: number[] = (out.rulerNumbers ?? []).map((x: string) => parseFloat(String(x).replace(",", "."))).filter((x: number) => Number.isFinite(x));
    if (ruleOk && out.mark1 && out.mark2 && nums.length >= 3) {
      const i1 = nums.indexOf(parseFloat(out.mark1.label));
      const i2 = nums.indexOf(parseFloat(out.mark2.label));
      const step = Math.abs(nums[1] - nums[0]);
      if (i1 < 0 || i2 < 0 || !(step > 0)) ruleOk = false;
      else {
        const valueGap = Math.abs(parseFloat(out.mark2.label) - parseFloat(out.mark1.label));
        ruleOk = Math.abs(Math.abs(i2 - i1) * step - valueGap) <= step * 0.5;
      }
    }

    // measurement maths: fish length in pixels ÷ pixels per cm (using real pixel distances)
    const px = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot((p.x - q.x) * w, (p.y - q.y) * h);
    let lengthCm: number | null = null;
    let method: "points" | "estimate" | null = null;
    if (a && b && snout && tail && rulerCm >= 1 && px(a, b) > 10) {
      const v = (px(snout, tail) / px(a, b)) * rulerCm;
      if (v > 3 && v < 400) {
        lengthCm = Math.round(v * 2) / 2;
        method = "points";
      }
    }
    if (lengthCm === null && typeof out.lengthCm === "number" && out.lengthCm > 3 && out.lengthCm < 400) {
      lengthCm = Math.round(out.lengthCm * 2) / 2;
      method = "estimate";
    }

    // Two readings of the same photo: the measured points and the model's own estimate.
    // If they disagree, or the model gave no estimate, ask the angler to check the length.
    const own = typeof out.lengthCm === "number" ? out.lengthCm : null;
    const unsure =
      lengthCm === null ||
      lengthCm < 8 ||
      !ruleOk ||
      (method === "points" && (own === null || Math.abs(own - lengthCm) / Math.max(own, lengthCm) > 0.2));

    return NextResponse.json({
      ok: true,
      unsure,
      speciesId,
      speciesConfidence: out.speciesConfidence,
      rulerVisible: Boolean(out.rulerVisible),
      lengthCm,
      method,
      modelLengthCm: typeof out.lengthCm === "number" ? out.lengthCm : null,
      ruleOk,
      labels: [out.mark1?.label, out.markMid?.label, out.mark2?.label],
      rulerNumbers: out.rulerNumbers,
      points: method === "points" ? { a, b, snout, tail, rulerCm } : null,
    });
  } catch {
    return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
  }
}
