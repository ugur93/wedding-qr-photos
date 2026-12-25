"use client";
import { createContext, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, LANGS, STRINGS, type Lang, type Strings } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; t: Strings; setLang: (l: Lang) => void }>({
  lang: "en", t: STRINGS.en, setLang: () => {},
});
export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;

export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState(initial);
  const router = useRouter();
  const value = useMemo(() => ({
    lang,
    t: STRINGS[lang],
    setLang: (l: Lang) => {
      setLangState(l);
      document.documentElement.lang = l;
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      router.refresh(); // for text rendered on the server (QR cards, page title)
    },
  }), [lang, router]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function LangSwitch({ full }: { full?: boolean }) {
  const { lang, t, setLang } = useI18n();
  return (
    <div className="lang" role="group" aria-label={t.language}>
      {LANGS.map((l) => (
        <button key={l} type="button" lang={l} aria-label={STRINGS[l].languageName} aria-pressed={l === lang} onClick={() => setLang(l)}>
          {full ? STRINGS[l].languageName : { en: "EN", tr: "TR", nb: "NO" }[l]}
        </button>
      ))}
    </div>
  );
}
