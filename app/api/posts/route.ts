import { NextResponse } from "next/server";
import { isAdmin, isGuest, unauthorized } from "@/lib/auth";
import { getSite } from "@/lib/settings";
import { db, toPost } from "@/lib/db";
import { contentTypeForKey, isValidKey, statObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isGuest())) return unauthorized();
  const posts = await db.list(false);
  return NextResponse.json({ posts: posts.map(toPost) });
}

/** Step 2 of an upload: after the file is stored, save the post (name, message, links). */
export async function POST(req: Request) {
  if (!(await isGuest())) return unauthorized();
  const b = await req.json().catch(() => ({}));

  const guestName = String(b.guestName ?? "").trim().slice(0, 60);
  const message = String(b.message ?? "").trim().slice(0, 500);
  const mediaKey = String(b.mediaKey ?? "");
  const thumbKey = b.thumbKey ? String(b.thumbKey) : null;

  if (!guestName) return NextResponse.json({ error: "Please add your name" }, { status: 400 });
  if (!isValidKey(mediaKey, "uploads")) return NextResponse.json({ error: "Bad upload" }, { status: 400 });
  if (thumbKey && !isValidKey(thumbKey, "thumbs")) return NextResponse.json({ error: "Bad thumbnail" }, { status: 400 });

  const size = await statObject(mediaKey);
  if (size === null) return NextResponse.json({ error: "Upload not found, please try again" }, { status: 400 });

  const kind = contentTypeForKey(mediaKey).split("/")[0];
  const type = kind === "video" || kind === "audio" ? kind : "photo";
  const dim = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 20000 ? (v as number) : null);
  const rec = await db.create({
    guest_name: guestName,
    message,
    type,
    media_key: mediaKey,
    thumb_key: thumbKey && (await statObject(thumbKey)) !== null ? thumbKey : null,
    width: dim(b.width),
    height: dim(b.height),
    size,
    // Voice messages go only to the couple, so there is nothing to approve.
    status: type !== "audio" && (await getSite()).requireApproval && !(await isAdmin()) ? "pending" : "approved",
  });
  return NextResponse.json({ post: toPost(rec) });
}
