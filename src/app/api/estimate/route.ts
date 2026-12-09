// Guesses the species and total length of a fish from one photo taken next to a ruler.
// The photo is sent once to Anthropic's Claude API and is not stored anywhere by this app.
import { NextResponse } from "next/server";
import { SPECIES } from "@/data/species";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);

const SCHEMA = {
  type: "object",
  properties: {
    speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
    speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
    rulerVisible: { type: "boolean" },
    lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
  },
  required: ["speciesId", "speciesConfidence", "rulerVisible", "lengthCm"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const PROMPT = `A recreational angler in Abu Dhabi photographed a fish, usually next to a ruler or tape measure.

1. Species: pick the matching id from this list, or null if it is none of them or you are not reasonably sure.
${LIST}

2. Length: look for any measuring scale next to the fish: a ruler, tape measure, measuring board, scale bar, or printed scale with cm or mm marks. If one is visible, ALWAYS give your best estimate of the fish's TOTAL length, from the tip of the snout to the tip of the tail, in centimetres, rounded to 0.5. Method: find two marks you can read clearly, work out how long one centimetre is in the photo, and apply that to the fish; extend the scale if the fish is longer than the visible ruler. Give a number even if the marks are partly unclear. Only if there is no measuring scale at all, set rulerVisible false and lengthCm null. Never guess a length without a scale.`;

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });

  // Only this app's own pages may call this (it costs money per photo).
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });

  let image: unknown;
  try {
    image = (await req.json()).image;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof image !== "string" || image.length < 100 || image.length > 3_500_000) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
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
              { type: "text", text: PROMPT },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return NextResponse.json({ ok: false, reason: `model ${res.status}` }, { status: 502 });
    const data = await res.json();
    const text = data.content?.find((b: { type: string }) => b.type === "text")?.text;
    const out = JSON.parse(text);
    const speciesId = IDS.includes(out.speciesId) ? out.speciesId : null;
    const lengthCm =
      typeof out.lengthCm === "number" && out.lengthCm > 3 && out.lengthCm < 400 ? Math.round(out.lengthCm * 2) / 2 : null;
    return NextResponse.json({
      ok: true,
      speciesId,
      speciesConfidence: out.speciesConfidence,
      rulerVisible: Boolean(out.rulerVisible),
      lengthCm,
    });
  } catch {
    return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
  }
}
