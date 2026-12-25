import { NextResponse } from "next/server";
import { isAdmin, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteObject } from "@/lib/storage";
import type { PostStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };
const STATUSES: PostStatus[] = ["approved", "pending", "hidden"];

export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await params;
  const { status, highlight } = await req.json().catch(() => ({}));
  if (typeof highlight === "boolean") {
    const ok = await db.setHighlight(id, highlight);
    return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!STATUSES.includes(status)) return NextResponse.json({ error: "Bad status" }, { status: 400 });
  const ok = await db.setStatus(id, status);
  return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await params;
  const removed = await db.remove(id);
  if (!removed) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await deleteObject(removed.media_key);
  if (removed.thumb_key) await deleteObject(removed.thumb_key);
  return NextResponse.json({ ok: true });
}
