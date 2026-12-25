// All settings come from environment variables (see .env.example).

function env(name: string, fallback = ""): string {
  return (process.env[name] ?? fallback).trim();
}

function int(name: string, fallback: number): number {
  const n = parseInt(env(name), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const THEMES = ["rose", "sage", "sky", "apricot"] as const;
export type Theme = (typeof THEMES)[number];

export const config = {
  theme: THEMES.find((t) => t === env("THEME").toLowerCase()) ?? "rose",
  coupleNames: env("COUPLE_NAMES", "Anna & James"),
  weddingDate: env("WEDDING_DATE", ""), // free text, e.g. "21 December 2026"
  // Empty = each app shows its own default greeting in the guest's language.
  welcomeMessage: env("WELCOME_MESSAGE", ""),
  coverImageUrl: env("COVER_IMAGE_URL", ""),
  // Used for the QR code. On Vercel the project's own address is known; otherwise it falls back to the request host.
  siteUrl: env("SITE_URL") || (env("VERCEL_PROJECT_PRODUCTION_URL") && `https://${env("VERCEL_PROJECT_PRODUCTION_URL")}`),
  eventPin: env("EVENT_PIN", ""), // optional: guests must enter this to view/upload
  adminPin: env("ADMIN_PIN", "changeme"),
  sessionSecret: env("SESSION_SECRET", "dev-secret-change-me"),
  requireApproval: env("REQUIRE_APPROVAL", "false").toLowerCase() === "true",
  maxImageMb: int("MAX_IMAGE_MB", 25),
  maxVideoMb: int("MAX_VIDEO_MB", 200),

  // Written out in full: `convex deploy` provides it at build time, and Next.js only fills it in this way.
  convexUrl: (process.env.NEXT_PUBLIC_CONVEX_URL ?? "").trim(),
  databaseSecret: env("DATABASE_SECRET"), // the same value is set in the Convex dashboard

  r2AccountId: env("R2_ACCOUNT_ID"),
  r2AccessKeyId: env("R2_ACCESS_KEY_ID"),
  r2SecretAccessKey: env("R2_SECRET_ACCESS_KEY"),
  r2Bucket: env("R2_BUCKET"),
  r2PublicUrl: env("R2_PUBLIC_URL").replace(/\/+$/, ""), // e.g. https://media.example.com
};

export const useConvex = Boolean(config.convexUrl && config.databaseSecret);
export const useR2 = Boolean(
  config.r2AccountId && config.r2AccessKeyId && config.r2SecretAccessKey && config.r2Bucket && config.r2PublicUrl
);

/** What the couple can change in /admin (see settings.ts). */
export interface SiteDetails {
  coupleNames: string;
  weddingDate: string;
  welcomeMessage: string;
  theme: Theme;
  requireApproval: boolean;
  /** After the wedding: the guest page says thank you and puts the highlights first. */
  thankYou: boolean;
  thankYouMessage: string;
}

/** Settings that are safe to send to the browser. */
export function publicConfig(site: SiteDetails) {
  return {
    coupleNames: site.coupleNames,
    weddingDate: site.weddingDate,
    welcomeMessage: site.welcomeMessage,
    thankYou: site.thankYou,
    thankYouMessage: site.thankYouMessage,
    coverImageUrl: config.coverImageUrl,
    requireApproval: site.requireApproval,
    maxImageMb: config.maxImageMb,
    maxVideoMb: config.maxVideoMb,
    convexUrl: useConvex ? config.convexUrl : "", // for live updates
  };
}
export type PublicConfig = ReturnType<typeof publicConfig>;
