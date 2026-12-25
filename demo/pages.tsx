"use client";
// The real components, fed from the pretend server in mock.ts.
import AdminPanel from "@/components/AdminPanel";
import CardDesigner from "@/components/CardDesigner";
import GuestApp from "@/components/GuestApp";
import { LangSwitch, useT } from "@/components/I18n";
import Slideshow from "@/components/Slideshow";
import { useDemo } from "./DemoShell";

export function DemoGuest() {
  const { site, posts } = useDemo();
  return <GuestApp cfg={{ ...site, coverImageUrl: "", maxImageMb: 25, maxVideoMb: 200, convexUrl: "" }} initialPosts={posts} />;
}

export function DemoAdmin({ url }: { url: string }) {
  return <AdminPanel site={useDemo().site} guestUrl={url} eventPin="" demoMode={false} defaultAdminPin={false} />;
}

export function DemoCards({ url, matrix }: { url: string; matrix: string[] }) {
  const { site, card } = useDemo();
  const t = useT();
  return (
    <main className="qr-page">
      <div className="qr-toolbar no-print">
        <h1>{t.cardsTitle}</h1>
        <a className="btn btn-light btn-sm" href="/admin">{t.back}</a>
      </div>
      <div className="no-print row">{t.cardsLanguage} <LangSwitch full /></div>
      <p className="no-print qr-url">{t.codeOpens} <b>{url}</b></p>
      <CardDesigner site={site} saved={card} matrix={matrix} pin="" />
    </main>
  );
}

export function DemoSlideshow({ qr }: { qr: string }) {
  const { site, posts } = useDemo();
  return <Slideshow initialPosts={posts} qrSvg={qr} title={site.coupleNames} convexUrl="" pollMs={4000} />;
}
