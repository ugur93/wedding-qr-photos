// A pretend server for the demo. It answers the same requests as app/api/, but keeps everything
// in this browser: posts and settings in localStorage, uploaded files in the Cache API.
import type { CardSettings } from "@/lib/card";
import type { SiteDetails } from "@/lib/config";
import type { Comment, Post } from "@/lib/types";

export const BASE = process.env.NEXT_PUBLIC_DEMO_BASE ?? "";
const KEY = "wq_demo";
const FILES = "wq-demo-files";

type Stored = Post & { size: number };
interface State { posts: Stored[]; comments: Comment[]; site: SiteDetails; card: Partial<CardSettings> }
export interface DemoData { posts: Post[]; site: SiteDetails; card: Partial<CardSettings> }

function samples(): State {
  const comments: Comment[] = [];
  const at = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const post = (minutes: number, guestName: string, file: string, message: string, likes: number, more: Partial<Stored> = {}): Stored => {
    const type = file.endsWith(".mp4") ? "video" : file.endsWith(".m4a") ? "audio" : "photo";
    const media = `${BASE}/media/${file}`;
    return {
      id: `sample-${file.split(".")[0]}`, guestName, message, type, mediaUrl: media,
      thumbUrl: type === "video" ? media.replace(".mp4", "-thumb.jpg") : type === "photo" ? media : null,
      width: 900, height: 1200, likes, commentCount: 0, status: "approved", highlight: false, createdAt: at(minutes), size: 60_000, ...more,
    };
  };
  const posts = [
    post(3, "Lina", "dance.mp4", "The dance floor is ON FIRE 🔥", 14, { size: 455_535 }),
    post(9, "Grandma Rosa", "sunset.jpg", "My darling Anna, I have waited for this day since you were a little girl. Look after each other always, and dance in the kitchen. ❤️", 31, { highlight: true }),
    post(16, "Jonas", "toast.jpg", "Cheers! 🥂", 8),
    post(20, "The band", "tune.m4a", "", 0),
    post(24, "The Bergmann family", "sparklers.mp4", "Sparkler send-off ✨", 19, { highlight: true, size: 117_284 }),
    post(41, "Sofia & Leo", "cake.jpg", "", 6),
    post(55, "Ingrid", "table.jpg", "Bord 7 sier hei!", 5),
    post(78, "Elif", "bouquet.jpg", "Ne güzel bir gelin buketi! Bir ömür boyu mutluluklar 💐", 12, { highlight: true }),
    post(96, "Mark", "rings.jpg", "Ring bearer duty complete 💍", 9),
  ];
  const say = (file: string, minutes: number, guestName: string, text: string) => {
    const p = posts.find((x) => x.id === `sample-${file}`)!;
    p.commentCount++;
    comments.push({ id: `c${comments.length}`, postId: p.id, guestName, text, createdAt: at(minutes) });
  };
  say("sunset", 8, "Anna", "Grandma, I love you ❤️");
  say("sunset", 6, "Mehmet", "Allah mesut etsin!");
  say("toast", 12, "Sofia", "To the happy couple!");
  return {
    posts, comments, card: {},
    site: { coupleNames: "Anna & James", weddingDate: "21 June 2027", welcomeMessage: "", theme: "rose", requireApproval: false, thankYou: false, thankYouMessage: "" },
  };
}

function read(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved?.posts) return saved;
  } catch { /* start again */ }
  const fresh = samples();
  write(fresh);
  return fresh;
}
const write = (s: State) => localStorage.setItem(KEY, JSON.stringify(s));

export async function resetDemo() {
  localStorage.removeItem(KEY);
  await caches.delete(FILES).catch(() => {});
  location.href = BASE + "/";
}

// ---------- Files ----------
const urls = new Map<string, string>();
const fileUrl = (key: string) => `${BASE}/demo-files/${key}`;

/** Uploaded files are stored as "upload:<key>"; the page needs an address it can show. */
async function resolve(link: string | null): Promise<string | null> {
  if (!link?.startsWith("upload:")) return link;
  const key = link.slice(7);
  if (!urls.has(key)) {
    const hit = await caches.open(FILES).then((c) => c.match(fileUrl(key))).catch(() => undefined);
    if (hit) urls.set(key, URL.createObjectURL(await hit.blob()));
  }
  return urls.get(key) ?? null;
}
const show = async (p: Stored): Promise<Stored> => ({ ...p, mediaUrl: (await resolve(p.mediaUrl)) ?? "", thumbUrl: await resolve(p.thumbUrl) });
const forGuests = (s: State) => Promise.all(s.posts.filter((p) => p.status === "approved" && p.type !== "audio").map(show));

export async function loadDemo(): Promise<DemoData> {
  const s = read();
  return { posts: await forGuests(s), site: s.site, card: s.card };
}

/** Stands in for the browser's upload request: "sends" the file into this browser's cache. */
class FakeUpload {
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  private key = "";
  private type = "";
  open(_method: string, url: string) { this.key = url; }
  setRequestHeader(_name: string, value: string) { this.type = value; }
  async send(blob: Blob) {
    try {
      for (let i = 1; i <= 5; i++) {
        await new Promise((r) => setTimeout(r, 90));
        this.upload.onprogress?.({ lengthComputable: true, loaded: i, total: 5 });
      }
      urls.set(this.key, URL.createObjectURL(blob));
      const response = new Response(blob, { headers: { "Content-Type": this.type } });
      await caches.open(FILES).then((c) => c.put(fileUrl(this.key), response)).catch(() => {});
      this.status = 200;
      this.onload?.();
    } catch { this.onerror?.(); }
  }
}

// ---------- Requests ----------
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

async function answer(path: string, method: string, body: any, onSite: (s: SiteDetails) => void): Promise<Response> {
  const s = read();
  const done = (data: unknown = { ok: true }) => { write(s); return json(data); };
  const [, id, action] = path.match(/^\/api\/(?:admin\/)?posts\/([^/]+)(?:\/(\w+))?$/) ?? [];
  const post = s.posts.find((p) => p.id === id);

  if (path === "/api/posts" && method === "GET") {
    // Pretend other guests are liking things while the slideshow is on.
    if (location.pathname.includes("/slideshow")) {
      for (let n = Math.floor(Math.random() * 5); n > 0; n--) {
        const visible = s.posts.filter((p) => p.type !== "audio");
        if (visible.length) visible[Math.floor(Math.random() * visible.length)].likes++;
      }
      write(s);
    }
    return json({ posts: await forGuests(s) });
  }
  if (path === "/api/posts" && method === "POST") {
    const type = body.mediaKey.split("/")[0] as Post["type"];
    const created: Stored = {
      id: crypto.randomUUID(), guestName: body.guestName, message: body.message.trim(), type,
      mediaUrl: "upload:" + body.mediaKey, thumbUrl: body.thumbKey && "upload:" + body.thumbKey, width: body.width, height: body.height,
      likes: 0, commentCount: 0, status: s.site.requireApproval && type !== "audio" ? "pending" : "approved",
      highlight: false, createdAt: new Date().toISOString(), size: Number(body.mediaKey.split("/")[1]) || 0,
    };
    s.posts.unshift(created);
    return done({ post: await show(created) });
  }
  if (path === "/api/upload-url") {
    const kind = body.contentType.split("/")[0];
    const key = `${kind === "image" ? "photo" : kind}/${body.size}/${crypto.randomUUID()}`;
    return json({ key, url: key });
  }
  if (path === "/api/admin/settings") {
    if (body.site) { s.site = { ...s.site, ...body.site }; onSite(s.site); }
    if (body.card) s.card = body.card;
    return done();
  }
  if (path === "/api/admin/posts") return json({ posts: await Promise.all(s.posts.map(show)) });
  if (path === "/api/admin/download") return json({ parts: [{ part: 1, count: s.posts.length, bytes: s.posts.reduce((n, p) => n + p.size, 0) }] });
  if (path === "/api/admin/logout") return json({ ok: true });

  const commentId = path.match(/^\/api\/admin\/comments\/(.+)$/)?.[1];
  if (commentId) {
    const c = s.comments.find((x) => x.id === commentId);
    const owner = s.posts.find((p) => p.id === c?.postId);
    if (owner) owner.commentCount--;
    s.comments = s.comments.filter((x) => x !== c);
    return done();
  }
  if (!post) return json({ error: "Not found" }, 404);
  if (action === "like") { post.likes++; return done({ likes: post.likes }); }
  if (action === "comments" && method === "GET") return json({ comments: s.comments.filter((c) => c.postId === id) });
  if (action === "comments") {
    const comment: Comment = { id: crypto.randomUUID(), postId: id, guestName: body.guestName, text: body.text.trim(), createdAt: new Date().toISOString() };
    s.comments.push(comment);
    post.commentCount++;
    return done({ comment });
  }
  if (method === "PATCH") { Object.assign(post, body); return done(); }
  if (method === "DELETE") {
    s.posts = s.posts.filter((p) => p !== post);
    s.comments = s.comments.filter((c) => c.postId !== id);
    return done();
  }
  return json({ error: "Not found" }, 404);
}

let started = false;
export function startMock(onSite: (s: SiteDetails) => void) {
  if (started) return;
  started = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return real(input, init);
    return answer(url.pathname, init?.method ?? "GET", init?.body ? JSON.parse(String(init.body)) : {}, onSite);
  };
  window.XMLHttpRequest = FakeUpload as unknown as typeof XMLHttpRequest;
}
