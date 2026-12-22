// Training data for our own Gulf fish model: kept only for people who turned on "Share my photos for
// training" in Settings (the app sends x-cc-train: 1). Server-only.
import { type Sql, ensureSchema, ID_RE } from "./db";
import type { clientIds } from "./server-events";

type Ids = ReturnType<typeof clientIds>;

export const wantsTraining = (req: Request) => req.headers.get("x-cc-train") === "1";

export async function saveTrainPhoto(
  sql: Sql,
  p: { id: string; ids: Ids; kind: string; image: string; width: number; height: number; ai: unknown },
) {
  await ensureSchema(sql);
  await sql`
    INSERT INTO app_train_photos (id, user_id, device_id, kind, image, width, height, ai, internal)
    VALUES (${p.id}, ${p.ids.userId}, ${p.ids.deviceId}, ${p.kind}, ${p.image}, ${p.width}, ${p.height},
            ${JSON.stringify(p.ai)}::jsonb, ${p.ids.internal})
    ON CONFLICT (id) DO NOTHING`;
}

/** Replaces the AI labels (the batch check's second look at the ruler gives the final lengths). */
export async function relabelAi(sql: Sql, id: string, deviceId: string | null, ai: unknown) {
  if (!ID_RE.test(id) || !deviceId) return;
  await ensureSchema(sql);
  await sql`UPDATE app_train_photos SET ai = ${JSON.stringify(ai)}::jsonb WHERE id = ${id} AND device_id = ${deviceId}`;
}

/** What the person finally confirmed: fish, length and result. */
export async function labelFinal(sql: Sql, id: string, deviceId: string | null, final: unknown) {
  if (!ID_RE.test(id) || !deviceId) return;
  await ensureSchema(sql);
  await sql`UPDATE app_train_photos SET final = ${JSON.stringify(final)}::jsonb WHERE id = ${id} AND device_id = ${deviceId}`;
}
