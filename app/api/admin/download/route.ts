// Download everything as ZIP files. Big collections are split into parts of about 1 GB,
// so each download finishes before the host's time limit.
import { NextResponse } from "next/server";
import archiver from "archiver";
import { PassThrough, Readable } from "stream";
import { isAdmin, unauthorized } from "@/lib/auth";
import { getSite } from "@/lib/settings";
import { db } from "@/lib/db";
import { readObject } from "@/lib/storage";
import type { CommentRecord, PostRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PART_BYTES = 1024 * 1024 * 1024;

function splitIntoParts(posts: PostRecord[]): PostRecord[][] {
  const parts: PostRecord[][] = [];
  let current: PostRecord[] = [];
  let bytes = 0;
  for (const p of posts) {
    if (current.length && bytes + p.size > PART_BYTES) {
      parts.push(current);
      current = [];
      bytes = 0;
    }
    current.push(p);
    bytes += p.size;
  }
  if (current.length) parts.push(current);
  return parts;
}

function fileName(p: PostRecord, index: number): string {
  const ext = p.media_key.split(".").pop();
  const name = p.guest_name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "guest";
  const when = p.created_at.slice(0, 16).replace("T", "_").replace(":", "");
  return `${String(index + 1).padStart(4, "0")}_${when}_${name}.${ext}`;
}

const zipPath = (p: PostRecord, i: number) => `${p.type === "audio" ? "voice-messages" : "media"}/${fileName(p, i)}`;

function csvCell(v: string) {
  return `"${v.replace(/"/g, '""')}"`;
}

async function guestbook(posts: PostRecord[]) {
  const byPost = new Map<string, CommentRecord[]>();
  for (const c of await db.allComments()) byPost.set(c.post_id, [...(byPost.get(c.post_id) ?? []), c]);
  const text = posts
    .map((p, i) => ({ p, i, comments: byPost.get(p.id) ?? [] }))
    .filter(({ p, comments }) => p.message || comments.length)
    .map(({ p, i, comments }) => {
      const head = `${p.guest_name} (${new Date(p.created_at).toLocaleString("en-GB")}) · ${fileName(p, i)}:`;
      const lines = [head, ...(p.message ? [p.message] : [])];
      for (const c of comments) lines.push(`    💬 ${c.guest_name}: ${c.text}`);
      return lines.join("\n") + "\n";
    })
    .join("\n");
  const csv = ["file,guest,message,type,likes,comments,uploaded_at"]
    .concat(
      posts.map((p, i) =>
        [
          fileName(p, i),
          p.guest_name,
          p.message,
          p.type,
          String(p.likes),
          (byPost.get(p.id) ?? []).map((c) => `${c.guest_name}: ${c.text}`).join("\n"),
          p.created_at,
        ]
          .map(csvCell)
          .join(","),
      ),
    )
    .join("\n");
  return { text: `Messages for ${(await getSite()).coupleNames}\n\n${text}`, csv };
}

export async function GET(req: Request) {
  if (!(await isAdmin())) return unauthorized();
  const posts = (await db.list(true)).filter((p) => p.status !== "hidden").reverse(); // oldest first
  const indexed = posts.map((p, i) => ({ p, i }));
  const parts = splitIntoParts(posts);
  const url = new URL(req.url);

  if (url.searchParams.has("list")) {
    return NextResponse.json({
      parts: parts.map((ps, i) => ({ part: i + 1, count: ps.length, bytes: ps.reduce((s, p) => s + p.size, 0) })),
    });
  }

  if (url.searchParams.has("guestbook")) {
    return new NextResponse((await guestbook(posts)).csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="wedding-guestbook.csv"',
      },
    });
  }

  const partNo = parseInt(url.searchParams.get("part") ?? "1", 10);
  const selected = parts[partNo - 1];
  if (!selected) return NextResponse.json({ error: "No such part" }, { status: 404 });
  const ids = new Set(selected.map((p) => p.id));

  const out = new PassThrough();
  const zip = archiver("zip", { store: true }); // photos/videos are already compressed
  zip.on("error", (e) => out.destroy(e));
  zip.pipe(out);

  (async () => {
    const gb = await guestbook(posts);
    zip.append(gb.text, { name: "guestbook.txt" });
    zip.append("\uFEFF" + gb.csv, { name: "guestbook.csv" });
    for (const { p, i } of indexed) {
      if (!ids.has(p.id)) continue;
      try {
        const stream = await readObject(p.media_key);
        await new Promise<void>((resolve, reject) => {
          stream.once("end", resolve).once("error", reject);
          zip.append(stream, { name: zipPath(p, i), date: new Date(p.created_at) });
        });
      } catch (e) {
        zip.append(`Could not read ${p.media_key}: ${e}`, { name: `errors/${fileName(p, i)}.txt` });
      }
    }
    await zip.finalize();
  })().catch((e) => out.destroy(e));

  const name = parts.length > 1 ? `wedding-photos-part-${partNo}-of-${parts.length}.zip` : "wedding-photos.zip";
  return new NextResponse(Readable.toWeb(out) as ReadableStream, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
