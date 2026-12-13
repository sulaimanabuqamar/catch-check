// Password gate for /admin. The password lives only in the ADMIN_PASSWORD environment variable
// (Vercel production + the gitignored .env.local). The cookie holds a hash, never the password.
import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "cc_admin";
export const ADMIN_MAX_AGE = 12 * 3600;

const hash = (s: string) =>
  createHash("sha256").update(`catch-check-admin-v1:${s}`).digest();

function same(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The value stored in the admin cookie after a correct password. */
export function sessionToken() {
  const pw = process.env.ADMIN_PASSWORD;
  return pw ? hash(`session:${pw}`).toString("hex") : null;
}

export function passwordOk(input: string) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.length < 12) return false;
  return same(hash(input), hash(pw));
}

export async function isAdmin() {
  const token = sessionToken();
  if (!token) return false;
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(c) && same(Buffer.from(c!), Buffer.from(token));
}

/** For route handlers: reads the cookie from the request. */
export function isAdminRequest(req: Request) {
  const token = sessionToken();
  if (!token) return false;
  const m = (req.headers.get("cookie") ?? "").match(
    new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`),
  );
  return Boolean(m) && same(Buffer.from(m![1]), Buffer.from(token));
}
