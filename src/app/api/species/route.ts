// Species only, for fish that were already found and cut out of the photo by our own code: every
// cut-out goes to Anthropic's Claude API in one request, and Claude names each fish from the app's
// species list. No lengths are asked for here; those come from our own code.
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { clientIds, logEvent } from "@/lib/server-events";
import { SPECIES } from "@/data/species";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);
const MAX_CROPS = 12;

const SCHEMA = {
  type: "object",
  properties: {
    fish: {
      type: "array",
      items: {
        type: "object",
        properties: {
          n: { type: "integer" },
          speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
          candidates: { type: "array", items: { type: "string", enum: IDS } },
          speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
        },
        required: ["n", "speciesId", "candidates", "speciesConfidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["fish"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const prompt = (n: number) => `These ${n} images are fish cut out of one photo of a catch in Abu Dhabi, numbered 1 to ${n} in the order given. For each, give n, speciesId: the matching id from this list, or null if it is none of them or you are not reasonably sure; candidates: up to 3 ids it could be, most likely first; and speciesConfidence.
${LIST}`;

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });

  let body: { crops?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const crops = Array.isArray(body.crops) ? (body.crops as unknown[]) : [];
  const good = crops.every((c) => typeof c === "string" && c.length >= 100 && c.length <= 600_000);
  if (!crops.length || crops.length > MAX_CROPS || !good) return NextResponse.json({ ok: false }, { status: 400 });

  const ids = clientIds(req);
  const usage = { input: 0, output: 0 };
  const t0 = Date.now();
  const record = (details: Record<string, unknown>) => {
    const sql = db();
    if (!sql) return;
    after(() =>
      logEvent(sql, {
        ...ids,
        name: "ai_request",
        screen: ids.screen ?? "batch",
        details: {
          ...details,
          kind: "species-crops",
          crops: crops.length,
          ms: Date.now() - t0,
          tries: 1,
          inputTokens: usage.input,
          outputTokens: usage.output,
          model: MODEL,
          bytes: Math.round((crops as string[]).reduce((s, c) => s + c.length, 0) * 0.75),
        },
      }).catch(() => {}),
    );
  };

  try {
    const content: object[] = [];
    (crops as string[]).forEach((c, i) => {
      content.push({ type: "text", text: `Fish ${i + 1}:` });
      content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: c } });
    });
    content.push({ type: "text", text: prompt(crops.length) });
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content }],
      }),
    });
    if (!res.ok) throw new Error(`model ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
    const data = await res.json();
    usage.input += Number(data.usage?.input_tokens) || 0;
    usage.output += Number(data.usage?.output_tokens) || 0;
    const out = JSON.parse(data.content?.find((b: { type: string }) => b.type === "text")?.text);
    const fish = (crops as string[]).map((_, i) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const f = (out.fish ?? []).find((x: any) => x.n === i + 1) ?? {};
      const speciesId = IDS.includes(f.speciesId) ? f.speciesId : null;
      const candidates = [
        ...new Set<string>((f.candidates ?? []).filter((c: string) => IDS.includes(c) && c !== speciesId)),
      ].slice(0, 3);
      return { speciesId, candidates, confidence: f.speciesConfidence ?? "low" };
    });
    record({ ok: true });
    return NextResponse.json({ ok: true, fish });
  } catch (e) {
    record({ ok: false, error: e instanceof Error ? e.message.slice(0, 400) : "model error" });
    return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
  }
}
