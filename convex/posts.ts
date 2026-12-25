import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { bumpRevision, requireServer } from "./guard";
import { mediaType, postStatus } from "./schema";

const toRecord = ({ _id, _creationTime, ...p }: Doc<"posts">) => ({
  ...p,
  id: _id as string,
  created_at: new Date(_creationTime).toISOString(),
});

/** Newest first. */
export const list = query({
  args: { secret: v.string(), includeAll: v.boolean() },
  handler: async (ctx, { secret, includeAll }) => {
    requireServer(secret);
    const posts = includeAll
      ? await ctx.db.query("posts").order("desc").take(5000)
      : await ctx.db.query("posts").withIndex("by_status", (q) => q.eq("status", "approved")).order("desc").take(5000);
    return posts.map(toRecord);
  },
});

export const get = query({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    requireServer(secret);
    const postId = ctx.db.normalizeId("posts", id);
    const post = postId && (await ctx.db.get(postId));
    return post ? toRecord(post) : null;
  },
});

export const create = mutation({
  args: {
    secret: v.string(),
    post: v.object({
      guest_name: v.string(),
      message: v.string(),
      type: mediaType,
      media_key: v.string(),
      thumb_key: v.union(v.string(), v.null()),
      width: v.union(v.number(), v.null()),
      height: v.union(v.number(), v.null()),
      size: v.number(),
      status: postStatus,
    }),
  },
  handler: async (ctx, { secret, post }) => {
    requireServer(secret);
    const id = await ctx.db.insert("posts", { ...post, likes: 0, comment_count: 0 });
    await bumpRevision(ctx);
    return toRecord((await ctx.db.get(id))!);
  },
});

/** Likes don't notify everyone (that would reload all phones on every tap); they show at the next refresh. */
export const like = mutation({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    requireServer(secret);
    const postId = ctx.db.normalizeId("posts", id);
    const post = postId && (await ctx.db.get(postId));
    if (!post) return null;
    await ctx.db.patch(post._id, { likes: post.likes + 1 });
    const hearts = await ctx.db.query("hearts").first();
    if (hearts) await ctx.db.patch(hearts._id, { count: hearts.count + 1 });
    else await ctx.db.insert("hearts", { count: 1 });
    return post.likes + 1;
  },
});

export const setStatus = mutation({
  args: { secret: v.string(), id: v.string(), status: postStatus },
  handler: async (ctx, { secret, id, status }) => {
    requireServer(secret);
    const postId = ctx.db.normalizeId("posts", id);
    if (!postId || !(await ctx.db.get(postId))) return false;
    await ctx.db.patch(postId, { status });
    await bumpRevision(ctx);
    return true;
  },
});

export const setHighlight = mutation({
  args: { secret: v.string(), id: v.string(), highlight: v.boolean() },
  handler: async (ctx, { secret, id, highlight }) => {
    requireServer(secret);
    const postId = ctx.db.normalizeId("posts", id);
    if (!postId || !(await ctx.db.get(postId))) return false;
    await ctx.db.patch(postId, { highlight });
    await bumpRevision(ctx);
    return true;
  },
});

/** Deletes the post and its comments. Returns the post, so the website can delete its files. */
export const remove = mutation({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    requireServer(secret);
    const postId = ctx.db.normalizeId("posts", id);
    const post = postId && (await ctx.db.get(postId));
    if (!post) return null;
    const comments = await ctx.db.query("comments").withIndex("by_post", (q) => q.eq("post_id", post._id)).collect();
    for (const c of comments) await ctx.db.delete(c._id);
    await ctx.db.delete(post._id);
    await bumpRevision(ctx);
    return toRecord(post);
  },
});
