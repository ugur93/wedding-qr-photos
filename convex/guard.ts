import type { MutationCtx } from "./_generated/server";

/**
 * Convex functions can be called by anyone who knows the project's address, so every function that
 * touches guests' data needs the secret only the website's server has. PINs are checked there.
 */
export function requireServer(secret: string) {
  const expected = process.env.DATABASE_SECRET;
  if (!expected) throw new Error("Set DATABASE_SECRET in the Convex dashboard (Settings → Environment Variables)");
  if (secret !== expected) throw new Error("DATABASE_SECRET doesn't match the one set in Convex");
}

/** Tell every open gallery that something changed. */
export async function bumpRevision(ctx: MutationCtx) {
  const row = await ctx.db.query("gallery").first();
  if (row) await ctx.db.patch(row._id, { revision: row.revision + 1 });
  else await ctx.db.insert("gallery", { revision: 1 });
}
