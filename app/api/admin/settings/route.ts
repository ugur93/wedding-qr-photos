import { NextResponse } from "next/server";
import { isAdmin, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanCard, cleanSite } from "@/lib/settings";

/** Saves the wedding details ({ site }) or the card design ({ card }). */
export async function PUT(req: Request) {
  if (!(await isAdmin())) return unauthorized();
  const body = await req.json().catch(() => null);
  if (body?.site) await db.saveSettings("site", cleanSite(body.site));
  else if (body?.card) await db.saveSettings("card", cleanCard(body.card));
  else return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
