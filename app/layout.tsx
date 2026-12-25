import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { getSite } from "@/lib/settings";
import { getLang, getStrings } from "@/lib/i18n/server";
import { I18nProvider } from "@/components/I18n";
import "./globals.css";

const serif = Instrument_Serif({ subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });
const sans = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getStrings();
  return {
    title: `${(await getSite()).coupleNames} · ${t.kicker}`,
    description: t.shareCta,
    robots: { index: false, follow: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: { rose: "#f8d5d8", sage: "#d5e0cb", sky: "#cfdff2", apricot: "#fbd9b8" }[(await getSite()).theme],
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, site] = await Promise.all([getLang(), getSite()]);
  return (
    <html lang={lang} className={`${serif.variable} ${sans.variable}`} data-look={site.theme}>
      <body>
        <I18nProvider initial={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
