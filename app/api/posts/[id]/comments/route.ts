import { NextResponse } from "next/server";
import { isGuest, unauthorized } from "@/lib/auth";
import { db, toComment } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/** Only approved posts can be read or commented on by guests. */
async function visiblePost(id: string) {
  if (!/^[0-9a-z-]{8,64}$/.test(id)) return null;
  const post = await db.get(id);
  return post && post.status === "approved" ? post : null;
}

export async function GET(_req: Request, { params }: Ctx) {
  if (!(await isGuest())) return unauthorized();
  const { id } = await params;
  if (!(await visiblePost(id))) return notFound();
  const comments = await db.listComments(id);
  return NextResponse.json({ comments: comments.map(toComment) });
}

export async function POST(req: Request, { params }: Ctx) {
  if (!(await isGuest())) return unauthorized();
  const { id } = await params;
  if (!(await visiblePost(id))) return notFound();
  const b = await req.json().catch(() => ({}));
  const guestName = String(b.guestName ?? "").trim().slice(0, 60);
  const text = String(b.text ?? "").trim().slice(0, 500);
  if (!guestName) return NextResponse.json({ error: "Please add your name" }, { status: 400 });
  if (!text) return NextResponse.json({ error: "Comment is empty" }, { status: 400 });
  const rec = await db.addComment({ post_id: id, guest_name: guestName, text });
  return NextResponse.json({ comment: toComment(rec) });
}
