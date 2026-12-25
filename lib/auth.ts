import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { config } from "./config";

export const GUEST_COOKIE = "wq_guest";
export const ADMIN_COOKIE = "wq_admin";
const MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export function sign(value: string): string {
  return createHmac("sha256", config.sessionSecret).update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const guestToken = () => sign("guest:" + config.eventPin);
const adminToken = () => sign("admin:" + config.adminPin);

export async function isAdmin(): Promise<boolean> {
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(c && safeEqual(c, adminToken()));
}

/** Guests are allowed in if there is no event PIN, or they entered it (admins always are). */
export async function isGuest(): Promise<boolean> {
  if (!config.eventPin) return true;
  const c = (await cookies()).get(GUEST_COOKIE)?.value;
  if (c && safeEqual(c, guestToken())) return true;
  return isAdmin();
}

export function checkPin(kind: "guest" | "admin", pin: string): boolean {
  const expected = kind === "guest" ? config.eventPin : config.adminPin;
  return Boolean(expected) && safeEqual(pin.trim(), expected);
}

export function setAuthCookie(res: NextResponse, kind: "guest" | "admin") {
  res.cookies.set(kind === "guest" ? GUEST_COOKIE : ADMIN_COOKIE, kind === "guest" ? guestToken() : adminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function unauthorized(message = "Not allowed") {
  return NextResponse.json({ error: message }, { status: 401 });
}
