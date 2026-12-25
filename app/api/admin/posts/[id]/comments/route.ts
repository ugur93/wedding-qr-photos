import { NextResponse } from "next/server";
import { isAdmin, unauthorized } from "@/lib/auth";
import { db, toComment } from "@/lib/db";

/** Admin view of a post's comments, whatever the post's status. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await params;
  const comments = await db.listComments(id);
  return NextResponse.json({ comments: comments.map(toComment) });
}
