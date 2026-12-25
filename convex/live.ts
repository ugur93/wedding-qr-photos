import { query } from "./_generated/server";

/**
 * This and `hearts` are the only functions without the secret: guests' browsers watch this number and reload the gallery
 * from the website when it changes. It reveals nothing about the photos, so the event PIN still counts.
 */
export const revision = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query("gallery").first())?.revision ?? 0,
});

/** How many likes there have been in total. The slideshow watches it to let hearts float up. */
export const hearts = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query("hearts").first())?.count ?? 0,
});
