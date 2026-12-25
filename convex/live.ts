import { query } from "./_generated/server";

/**
 * The only function without the secret: guests' browsers watch this number and reload the gallery
 * from the website when it changes. It reveals nothing about the photos, so the event PIN still counts.
 */
export const revision = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query("gallery").first())?.revision ?? 0,
});
