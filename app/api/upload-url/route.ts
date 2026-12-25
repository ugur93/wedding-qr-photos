import { NextResponse } from "next/server";
import { isGuest, unauthorized } from "@/lib/auth";
import { config } from "@/lib/config";
import { createUploadUrl, newKey } from "@/lib/storage";

const MAX_VOICE_MB = 20; // recordings stop after two minutes, far below this
const MB = 1024 * 1024;

/** Step 1 of an upload: the browser asks where to send a file, then PUTs it there directly. */
export async function POST(req: Request) {
  if (!(await isGuest())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const contentType = String(body.contentType ?? "");
  const size = Number(body.size);
  const folder = body.kind === "thumb" ? "thumbs" : "uploads";

  if (!Number.isInteger(size) || size <= 0) {
    return NextResponse.json({ error: "Empty file" }, { status: 400 });
  }
  const isVideo = contentType.startsWith("video/");
  const isVoice = contentType.startsWith("audio/");
  const limit = folder === "thumbs" ? 5 * MB : (isVoice ? MAX_VOICE_MB : isVideo ? config.maxVideoMb : config.maxImageMb) * MB;
  if (size > limit) {
    return NextResponse.json(
      { error: `File is too big (max ${Math.round(limit / MB)} MB${isVideo ? " for videos" : ""})` },
      { status: 413 }
    );
  }
  const key = newKey(folder, contentType);
  if (!key) return NextResponse.json({ error: "This file type isn't supported" }, { status: 415 });

  const url = await createUploadUrl(key, contentType, size);
  return NextResponse.json({ key, url });
}
