// Fleet (Boat plan): a company owner, their boats, the fishermen who joined a boat with its invite code,
// and the checks those fishermen agreed to share with the owner. Server-only.
import { randomBytes } from "node:crypto";
import { type Sql } from "./db";
import { ensureBilling } from "./billing";

let ready: Promise<unknown> | null = null;
export function ensureFleet(sql: Sql) {
  ready ??= (async () => {
    await ensureBilling(sql);
    await sql`
      CREATE TABLE IF NOT EXISTS fleet_companies (
        id TEXT PRIMARY KEY,
        owner_key TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS fleet_boats (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        name TEXT NOT NULL,
        code TEXT UNIQUE NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS fleet_members (
        user_key TEXT PRIMARY KEY,
        boat_id TEXT NOT NULL,
        joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        consent_text TEXT NOT NULL
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS fleet_checks (
        id TEXT PRIMARY KEY,
        boat_id TEXT NOT NULL,
        user_key TEXT NOT NULL,
        ts TIMESTAMPTZ NOT NULL DEFAULT now(),
        day TEXT NOT NULL,
        kind TEXT NOT NULL,
        species TEXT,
        length_cm REAL,
        result TEXT,
        action TEXT,
        batch_id TEXT
      )`;
    await sql`CREATE INDEX IF NOT EXISTS fleet_checks_boat ON fleet_checks (boat_id, day)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

// No 0/O or 1/I, so a code read out over the radio is not misheard.
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function inviteCode() {
  const b = randomBytes(6);
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
}

export type Company = { id: string; name: string };
export async function companyOf(sql: Sql, ownerKey: string): Promise<Company | null> {
  await ensureFleet(sql);
  const r = (await sql`SELECT id, name FROM fleet_companies WHERE owner_key = ${ownerKey}`) as Company[];
  return r[0] ?? null;
}

export async function membership(sql: Sql, key: string) {
  await ensureFleet(sql);
  const r = (await sql`
    SELECT m.boat_id, b.name AS boat_name, c.name AS company_name
    FROM fleet_members m JOIN fleet_boats b ON b.id = m.boat_id JOIN fleet_companies c ON c.id = b.company_id
    WHERE m.user_key = ${key}`) as { boat_id: string; boat_name: string; company_name: string }[];
  return r[0] ?? null;
}
