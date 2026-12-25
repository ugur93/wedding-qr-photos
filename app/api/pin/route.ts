import { NextResponse } from "next/server";
import { checkPin, setAuthCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const { pin } = await req.json().catch(() => ({ pin: "" }));
  if (!checkPin("guest", String(pin ?? ""))) {
    return NextResponse.json({ error: "That PIN isn't right. Check your table card." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  setAuthCookie(res, "guest");
  return res;
}
