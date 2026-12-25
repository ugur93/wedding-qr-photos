// Which language to show. Used on the server, so the page arrives in the right language.
export type Lang = "en" | "tr" | "nb";
export const LANGS: Lang[] = ["en", "tr", "nb"];
export const LANG_COOKIE = "wq_lang";
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

const BY_COUNTRY: Record<string, Lang> = { TR: "tr", NO: "nb" };

/**
 * 1. What the guest picked by hand.
 * 2. Turkish or Norwegian anywhere in the phone's language list.
 * 3. The region set on the phone (e.g. "en-NO").
 * 4. The country the guest is in, from their internet connection (Vercel adds this header; no GPS, no permission).
 * 5. English.
 */
export function detectLang(saved: string | undefined, acceptLanguage: string | null, country: string | null): Lang {
  if (isLang(saved)) return saved;
  const tags = (acceptLanguage ?? "").split(",").map((part) => part.split(";")[0].trim().split("-"));
  for (const [code] of tags) {
    if (/^tr$/i.test(code)) return "tr";
    if (/^(nb|nn|no)$/i.test(code)) return "nb";
  }
  for (const tag of tags) {
    const lang = BY_COUNTRY[(tag[tag.length - 1] ?? "").toUpperCase()];
    if (tag.length > 1 && lang) return lang;
  }
  return BY_COUNTRY[(country ?? "").toUpperCase()] ?? "en";
}
