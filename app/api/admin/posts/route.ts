import { NextResponse } from "next/server";
import { isAdmin, unauthorized } from "@/lib/auth";
import { db, toPost } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return unauthorized();
  const records = await db.list(true);
  return NextResponse.json({
    posts: records.map((r) => ({ ...toPost(r), size: r.size })),
  });
}
