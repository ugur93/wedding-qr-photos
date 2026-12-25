import { isAdmin } from "@/lib/auth";
import { config } from "@/lib/config";
import { guestUrl, qrMatrix } from "@/lib/qr";
import { getCard, getSite } from "@/lib/settings";
import { getStrings } from "@/lib/i18n/server";
import CardDesigner from "@/components/CardDesigner";
import { LangSwitch } from "@/components/I18n";
import PinGate from "@/components/PinGate";

export const dynamic = "force-dynamic";

/** Design and print the QR cards, or download just the code. */
export default async function QrPage() {
  if (!(await isAdmin())) {
    return <PinGate kind="admin" />;
  }
  const [t, url, site, card] = await Promise.all([getStrings(), guestUrl(), getSite(), getCard()]);
  return (
    <main className="qr-page">
      <div className="qr-toolbar no-print">
        <h1>{t.cardsTitle}</h1>
        <a className="btn btn-light btn-sm" href="/admin">{t.back}</a>
      </div>
      <div className="no-print row">{t.cardsLanguage} <LangSwitch full /></div>
      <p className="no-print qr-url">
        {t.codeOpens} <b>{url}</b>.{" "}
        {!config.siteUrl && t.siteUrlWarning}
      </p>
      <CardDesigner site={site} saved={card} matrix={qrMatrix(url)} pin={config.eventPin} />
    </main>
  );
}
