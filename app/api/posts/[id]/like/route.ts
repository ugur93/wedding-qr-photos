import { NextResponse } from "next/server";
import { isGuest, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isGuest())) return unauthorized();
  const { id } = await params;
  if (!/^[0-9a-z-]{8,64}$/.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const likes = await db.like(id);
  if (likes === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ likes });
}
