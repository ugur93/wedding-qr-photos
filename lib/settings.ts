// What the couple can change in /admin. Until they do, the values come from the environment variables.
import { cache } from "react";
import { config, THEMES, type SiteDetails } from "./config";
import { db } from "./db";
import { CARD_DESIGNS, CARD_SIZES, QR_STYLES, type CardSettings, type CardTexts } from "./card";
import { LANGS } from "./i18n";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const oneOf = <T extends string>(list: readonly T[], v: unknown) => list.find((x) => x === v);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
/** Drops everything that wasn't valid. */
const known = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

export function cleanSite(input: unknown): Partial<SiteDetails> {
  const s = obj(input);
  return known({
    coupleNames: text(s.coupleNames, 80) || undefined, // never empty
    weddingDate: text(s.weddingDate, 60),
    welcomeMessage: text(s.welcomeMessage, 300),
    theme: oneOf(THEMES, s.theme),
    requireApproval: typeof s.requireApproval === "boolean" ? s.requireApproval : undefined,
    thankYou: typeof s.thankYou === "boolean" ? s.thankYou : undefined,
    thankYouMessage: text(s.thankYouMessage, 500),
  });
}

export function cleanCard(input: unknown): Partial<CardSettings> {
  const c = obj(input);
  const texts: CardSettings["texts"] = {};
  for (const lang of LANGS) {
    const t = obj(obj(c.texts)[lang]);
    texts[lang] = known({ heading: text(t.heading, 80), cta: text(t.cta, 120), steps: text(t.steps, 300), note: text(t.note, 120) }) as CardTexts;
  }
  return known({
    design: oneOf(CARD_DESIGNS, c.design),
    theme: oneOf(THEMES, c.theme),
    size: oneOf(CARD_SIZES, c.size),
    qrStyle: oneOf(QR_STYLES, c.qrStyle),
    qrColour: typeof c.qrColour === "boolean" ? c.qrColour : undefined,
    names: text(c.names, 80),
    date: text(c.date, 60),
    texts,
  });
}

// Read once per request, however many parts of the page need it.
const saved = cache(async () => obj(await db.getSettings()));

export const getSite = async (): Promise<SiteDetails> => ({
  coupleNames: config.coupleNames,
  weddingDate: config.weddingDate,
  welcomeMessage: config.welcomeMessage,
  theme: config.theme,
  requireApproval: config.requireApproval,
  thankYou: false,
  thankYouMessage: "",
  ...cleanSite((await saved()).site),
});

export const getCard = async () => cleanCard((await saved()).card);
