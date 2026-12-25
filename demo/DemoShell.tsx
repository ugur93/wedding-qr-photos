"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { I18nProvider } from "@/components/I18n";
import { LANG_COOKIE, LANGS, type Lang } from "@/lib/i18n";
import { BASE, loadDemo, resetDemo, startMock, type DemoData } from "./mock";

const Ctx = createContext<DemoData | null>(null);
export const useDemo = () => useContext(Ctx)!;

function language(): Lang {
  const chosen = document.cookie.match(new RegExp(`${LANG_COOKIE}=(\\w+)`))?.[1];
  const wanted = [chosen, ...navigator.languages.map((l) => l.slice(0, 2).toLowerCase().replace(/^(no|nn)$/, "nb"))];
  return wanted.map((w) => LANGS.find((l) => l === w)).find(Boolean) ?? "en";
}

const PAGES = [["/", "Guest page"], ["/admin", "Admin"], ["/admin/qr", "QR cards"], ["/slideshow", "Slideshow"]];

export default function DemoShell({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<DemoData | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const path = usePathname().replace(/(.)\/$/, "$1");

  useEffect(() => {
    startMock((site) => setData((d) => d && { ...d, site }));
    setLang(language());
    loadDemo().then(setData);
    // Links in the real pages start at "/"; the demo lives in a folder.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      const href = a?.getAttribute("href");
      if (!a || !href?.startsWith("/") || (BASE && href.startsWith(BASE + "/"))) return;
      if (href.startsWith("/api/")) {
        e.preventDefault();
        alert("Downloading everything as a ZIP works on a real website, not in this demo.");
      } else a.setAttribute("href", BASE + href.replace(/\/?$/, "/"));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  const look = data?.site.theme;
  useEffect(() => { if (look) document.documentElement.dataset.look = look; }, [look]);

  if (!data) return null;
  return (
    <I18nProvider initial={lang}>
      {path !== "/slideshow" && (
        <nav className="demo-bar no-print" lang="en">
          <span><b>Demo.</b> Nothing you add leaves your browser.</span>
          {PAGES.map(([href, label]) => <a key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</a>)}
          <button onClick={resetDemo}>Start over</button>
        </nav>
      )}
      <Ctx.Provider value={data}>{children}</Ctx.Provider>
    </I18nProvider>
  );
}
