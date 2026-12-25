import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const mediaType = v.union(v.literal("photo"), v.literal("video"), v.literal("audio"));
export const postStatus = v.union(v.literal("approved"), v.literal("pending"), v.literal("hidden"));

export default defineSchema({
  posts: defineTable({
    guest_name: v.string(),
    message: v.string(),
    type: mediaType,
    media_key: v.string(),
    thumb_key: v.union(v.string(), v.null()),
    width: v.union(v.number(), v.null()),
    height: v.union(v.number(), v.null()),
    size: v.number(),
    status: postStatus,
    likes: v.number(),
    comment_count: v.number(),
    highlight: v.optional(v.boolean()), // picked by the couple
  }).index("by_status", ["status"]),

  comments: defineTable({
    post_id: v.id("posts"),
    guest_name: v.string(),
    text: v.string(),
  }).index("by_post", ["post_id"]),

  // One row with a counter that goes up whenever the gallery changes (see live.ts).
  gallery: defineTable({ revision: v.number() }),

  // One row counting every like, so hearts can float over the slideshow at once (see live.ts).
  hearts: defineTable({ count: v.number() }),

  // One row with what the couple changed in /admin (see settings.ts).
  settings: defineTable({ json: v.string() }),
});
