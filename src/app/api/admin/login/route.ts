import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  ADMIN_MAX_AGE,
  passwordOk,
  sessionToken,
} from "@/lib/admin-auth";

export async function POST(req: Request) {
  let pw = "";
  try {
    const f = await req.formData();
    pw = String(f.get("password") ?? "");
  } catch {}
  const url = new URL(req.url);
  if (!passwordOk(pw)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return NextResponse.redirect(new URL("/admin?e=1", url), 303);
  }
  const res = NextResponse.redirect(new URL("/admin", url), 303);
  res.cookies.set(ADMIN_COOKIE, sessionToken()!, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_MAX_AGE,
  });
  return res;
}
