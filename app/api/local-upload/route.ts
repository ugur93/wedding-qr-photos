// Only used when R2 is not configured: receives files and saves them under ./.data/files.
import { NextResponse } from "next/server";
import { createWriteStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { safeEqual, sign } from "@/lib/auth";
import { useR2 } from "@/lib/config";
import { isValidKey, LOCAL_DIR } from "@/lib/storage";

export async function PUT(req: Request) {
  if (useR2) return NextResponse.json({ error: "Not available" }, { status: 404 });
  const u = new URL(req.url);
  const key = u.searchParams.get("key") ?? "";
  const size = Number(u.searchParams.get("size"));
  const expires = Number(u.searchParams.get("expires"));
  const token = u.searchParams.get("token") ?? "";

  if (!isValidKey(key) || !safeEqual(token, sign(`upload:${key}:${size}:${expires}`)) || Date.now() > expires) {
    return NextResponse.json({ error: "Upload link is invalid or expired" }, { status: 403 });
  }
  if (!req.body) return NextResponse.json({ error: "Empty body" }, { status: 400 });

  const dest = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  const tmp = dest + ".part";
  let written = 0;
  const source = Readable.fromWeb(req.body as import("stream/web").ReadableStream);
  source.on("data", (chunk: Buffer) => {
    written += chunk.length;
    if (written > size) source.destroy(new Error("too big"));
  });
  try {
    await pipeline(source, createWriteStream(tmp));
  } catch {
    await fs.rm(tmp, { force: true });
    return NextResponse.json({ error: "Upload failed" }, { status: 400 });
  }
  if (written !== size) {
    await fs.rm(tmp, { force: true });
    return NextResponse.json({ error: "Upload incomplete" }, { status: 400 });
  }
  await fs.rename(tmp, dest);
  return new NextResponse(null, { status: 200 });
}
