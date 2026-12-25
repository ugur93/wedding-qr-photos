import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireServer } from "./guard";

/** What the couple changed in /admin, as JSON. The website checks the contents (see lib/settings.ts). */
export const get = query({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    requireServer(secret);
    return (await ctx.db.query("settings").first())?.json ?? null;
  },
});

/** Replaces one part ("site" or "card") and leaves the other as it is. */
export const save = mutation({
  args: { secret: v.string(), part: v.union(v.literal("site"), v.literal("card")), json: v.string() },
  handler: async (ctx, { secret, part, json }) => {
    requireServer(secret);
    const row = await ctx.db.query("settings").first();
    const next = JSON.stringify({ ...(row ? JSON.parse(row.json) : {}), [part]: JSON.parse(json) });
    if (row) await ctx.db.patch(row._id, { json: next });
    else await ctx.db.insert("settings", { json: next });
  },
});
