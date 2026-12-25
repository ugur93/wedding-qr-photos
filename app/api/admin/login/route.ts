import { NextResponse } from "next/server";
import { checkPin, setAuthCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const { pin } = await req.json().catch(() => ({ pin: "" }));
  if (!checkPin("admin", String(pin ?? ""))) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return NextResponse.json({ error: "Wrong admin PIN" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  setAuthCookie(res, "admin");
  return res;
}
