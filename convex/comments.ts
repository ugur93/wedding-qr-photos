import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { bumpRevision, requireServer } from "./guard";

const toRecord = (c: Doc<"comments">) => ({
  id: c._id as string,
  post_id: c.post_id as string,
  guest_name: c.guest_name,
  text: c.text,
  created_at: new Date(c._creationTime).toISOString(),
});

/** Oldest first. */
export const list = query({
  args: { secret: v.string(), postId: v.string() },
  handler: async (ctx, { secret, postId }) => {
    requireServer(secret);
    const id = ctx.db.normalizeId("posts", postId);
    if (!id) return [];
    return (await ctx.db.query("comments").withIndex("by_post", (q) => q.eq("post_id", id)).take(1000)).map(toRecord);
  },
});

/** Every comment, a page at a time (for the guestbook download). */
export const page = query({
  args: { secret: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { secret, paginationOpts }) => {
    requireServer(secret);
    const res = await ctx.db.query("comments").order("asc").paginate(paginationOpts);
    return { ...res, page: res.page.map(toRecord) };
  },
});

export const add = mutation({
  args: { secret: v.string(), postId: v.string(), guest_name: v.string(), text: v.string() },
  handler: async (ctx, { secret, postId, guest_name, text }) => {
    requireServer(secret);
    const id = ctx.db.normalizeId("posts", postId);
    const post = id && (await ctx.db.get(id));
    if (!post) throw new Error("Post not found");
    const commentId = await ctx.db.insert("comments", { post_id: post._id, guest_name, text });
    await ctx.db.patch(post._id, { comment_count: post.comment_count + 1 });
    await bumpRevision(ctx);
    return toRecord((await ctx.db.get(commentId))!);
  },
});

export const remove = mutation({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    requireServer(secret);
    const commentId = ctx.db.normalizeId("comments", id);
    const comment = commentId && (await ctx.db.get(commentId));
    if (!comment) return false;
    await ctx.db.delete(comment._id);
    const post = await ctx.db.get(comment.post_id);
    if (post) await ctx.db.patch(post._id, { comment_count: Math.max(0, post.comment_count - 1) });
    await bumpRevision(ctx);
    return true;
  },
});
