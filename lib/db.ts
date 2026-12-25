// Post storage: Convex in production, a local JSON file for trying it out.
import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { config, useConvex } from "./config";
import { publicUrl } from "./storage";
import type { Comment, CommentRecord, Post, PostRecord, PostStatus } from "./types";

export type NewPost = Omit<PostRecord, "id" | "likes" | "highlight" | "created_at">;
export type NewComment = Omit<CommentRecord, "id" | "created_at">;
/** Posts carry how many comments they have when read from the database. */
export type PostWithCount = PostRecord & { comment_count?: number };

interface Db {
  /** Everything, or only what guests may see: approved, and no voice messages. */
  list(includeAll: boolean): Promise<PostWithCount[]>;
  get(id: string): Promise<PostRecord | null>;
  create(p: NewPost): Promise<PostRecord>;
  like(id: string): Promise<number | null>;
  setStatus(id: string, status: PostStatus): Promise<boolean>;
  setHighlight(id: string, highlight: boolean): Promise<boolean>;
  remove(id: string): Promise<PostRecord | null>;
  listComments(postId: string): Promise<CommentRecord[]>;
  allComments(): Promise<CommentRecord[]>;
  addComment(c: NewComment): Promise<CommentRecord>;
  removeComment(id: string): Promise<boolean>;
  getSettings(): Promise<unknown>;
  saveSettings(part: "site" | "card", value: object): Promise<void>;
}

// ---------- Convex ----------
let client: ConvexHttpClient | null = null;
const convex = () => (client ??= new ConvexHttpClient(config.convexUrl));
const secret = config.databaseSecret;

// Every phone asks for the gallery regularly. Reading the whole list each time would use up Convex's
// free allowance, so it is kept here until the gallery's revision changes (or a minute passes, for likes).
const LIST_MS = 60_000;
let cached: { revision: number; at: number; posts: Promise<PostWithCount[]> } | null = null;

const forGuests = (posts: PostWithCount[]) => posts.filter((p) => p.type !== "audio");

async function visiblePosts(): Promise<PostWithCount[]> {
  const revision = await convex().query(api.live.revision, {});
  if (!cached || cached.revision !== revision || Date.now() - cached.at > LIST_MS) {
    const entry = { revision, at: Date.now(), posts: convex().query(api.posts.list, { secret, includeAll: false }).then(forGuests) };
    entry.posts.catch(() => { if (cached === entry) cached = null; });
    cached = entry;
  }
  return cached.posts;
}

const convexDb: Db = {
  list: (includeAll) => (includeAll ? convex().query(api.posts.list, { secret, includeAll }) : visiblePosts()),
  get: (id) => convex().query(api.posts.get, { secret, id }),
  create: (post) => convex().mutation(api.posts.create, { secret, post }),
  async like(id) {
    const likes = await convex().mutation(api.posts.like, { secret, id });
    cached = null;
    return likes;
  },
  setStatus: (id, status) => convex().mutation(api.posts.setStatus, { secret, id, status }),
  setHighlight: (id, highlight) => convex().mutation(api.posts.setHighlight, { secret, id, highlight }),
  remove: (id) => convex().mutation(api.posts.remove, { secret, id }),
  listComments: (postId) => convex().query(api.comments.list, { secret, postId }),
  async allComments() {
    const all: CommentRecord[] = [];
    for (let cursor: string | null = null; ; ) {
      const res: { page: CommentRecord[]; isDone: boolean; continueCursor: string } = await convex().query(
        api.comments.page,
        { secret, paginationOpts: { numItems: 1000, cursor } }
      );
      all.push(...res.page);
      if (res.isDone) return all;
      cursor = res.continueCursor;
    }
  },
  addComment: (c) =>
    convex().mutation(api.comments.add, { secret, postId: c.post_id, guest_name: c.guest_name, text: c.text }),
  removeComment: (id) => convex().mutation(api.comments.remove, { secret, id }),
  async getSettings() {
    return JSON.parse((await convex().query(api.settings.get, { secret })) ?? "{}");
  },
  async saveSettings(part, value) {
    await convex().mutation(api.settings.save, { secret, part, json: JSON.stringify(value) });
  },
};

// ---------- Local JSON file ----------
const FILE = path.join(process.cwd(), ".data", "posts.json");
const SETTINGS_FILE = path.join(process.cwd(), ".data", "settings.json"); // a list with one entry
const COMMENTS_FILE = path.join(process.cwd(), ".data", "comments.json");
let chain: Promise<unknown> = Promise.resolve();

async function readJson<T>(file: string): Promise<T[]> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return [];
  }
}
const readAll = () => readJson<PostRecord>(FILE);
const readComments = () => readJson<CommentRecord>(COMMENTS_FILE);

/** Run read-modify-write steps one at a time so concurrent uploads don't overwrite each other. */
function mutateFile<R, T>(file: string, fn: (rows: R[]) => T): Promise<T> {
  const run = chain.then(async () => {
    const rows = await readJson<R>(file);
    const result = fn(rows);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file + ".tmp", JSON.stringify(rows, null, 2));
    await fs.rename(file + ".tmp", file);
    return result;
  });
  chain = run.catch(() => {});
  return run;
}
const mutate = <T>(fn: (posts: PostRecord[]) => T) => mutateFile(FILE, fn);
const mutateComments = <T>(fn: (c: CommentRecord[]) => T) => mutateFile(COMMENTS_FILE, fn);

const localDb: Db = {
  async list(includeAll) {
    const [posts, comments] = await Promise.all([readAll(), readComments()]);
    const counts = new Map<string, number>();
    for (const c of comments) counts.set(c.post_id, (counts.get(c.post_id) ?? 0) + 1);
    return posts
      .filter((p) => includeAll || (p.status === "approved" && p.type !== "audio"))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((p) => ({ ...p, comment_count: counts.get(p.id) ?? 0 }));
  },
  async get(id) {
    return (await readAll()).find((p) => p.id === id) ?? null;
  },
  create(p) {
    return mutate((posts) => {
      const rec: PostRecord = { ...p, id: randomUUID(), likes: 0, created_at: new Date().toISOString() };
      posts.push(rec);
      return rec;
    });
  },
  like(id) {
    return mutate((posts) => {
      const p = posts.find((x) => x.id === id);
      if (!p) return null;
      p.likes += 1;
      return p.likes;
    });
  },
  setStatus(id, status) {
    return mutate((posts) => {
      const p = posts.find((x) => x.id === id);
      if (p) p.status = status;
      return Boolean(p);
    });
  },
  setHighlight(id, highlight) {
    return mutate((posts) => {
      const p = posts.find((x) => x.id === id);
      if (p) p.highlight = highlight;
      return Boolean(p);
    });
  },
  async remove(id) {
    const removed = await mutate((posts) => {
      const i = posts.findIndex((x) => x.id === id);
      return i >= 0 ? posts.splice(i, 1)[0] : null;
    });
    // A post takes its comments with it.
    if (removed) await mutateComments((c) => c.splice(0, c.length, ...c.filter((x) => x.post_id !== id)));
    return removed;
  },
  async listComments(postId) {
    return (await readComments())
      .filter((c) => c.post_id === postId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  },
  async allComments() {
    return (await readComments()).sort((a, b) => a.created_at.localeCompare(b.created_at));
  },
  addComment(c) {
    return mutateComments((rows) => {
      const rec: CommentRecord = { ...c, id: randomUUID(), created_at: new Date().toISOString() };
      rows.push(rec);
      return rec;
    });
  },
  removeComment(id) {
    return mutateComments((rows) => {
      const i = rows.findIndex((x) => x.id === id);
      if (i >= 0) rows.splice(i, 1);
      return i >= 0;
    });
  },
  async getSettings() {
    return (await readJson<object>(SETTINGS_FILE))[0] ?? {};
  },
  async saveSettings(part, value) {
    await mutateFile<object, void>(SETTINGS_FILE, (rows) => {
      rows[0] = { ...rows[0], [part]: value };
    });
  },
};

export const db: Db = useConvex ? convexDb : localDb;

export function toComment(r: CommentRecord): Comment {
  return { id: r.id, postId: r.post_id, guestName: r.guest_name, text: r.text, createdAt: r.created_at };
}

export function toPost(r: PostWithCount): Post {
  return {
    id: r.id,
    guestName: r.guest_name,
    message: r.message,
    type: r.type,
    mediaUrl: publicUrl(r.media_key),
    thumbUrl: r.thumb_key ? publicUrl(r.thumb_key) : null,
    width: r.width,
    height: r.height,
    likes: r.likes,
    commentCount: r.comment_count ?? 0,
    status: r.status,
    highlight: Boolean(r.highlight),
    createdAt: r.created_at,
  };
}
