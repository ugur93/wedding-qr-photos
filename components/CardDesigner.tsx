"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CARD_DESIGNS, CARD_SIZES, drawQr, QR_COLOURS, QR_STYLES, type CardSettings, type CardTexts } from "@/lib/card";
import type { SiteDetails } from "@/lib/config";
import { useI18n } from "./I18n";
import ThemePicker from "./ThemePicker";

interface Content { names: string; date: string; heading: string; cta: string; steps: string[]; note: string; pin: string }

export default function CardDesigner({ site, saved, matrix, pin }: {
  site: SiteDetails; saved: Partial<CardSettings>; matrix: string[]; pin: string;
}) {
  const { t, lang } = useI18n();
  const [card, setCard] = useState<CardSettings>({
    design: "classic", theme: site.theme, size: "cards", qrStyle: "square", qrColour: false, texts: {}, ...saved,
  });
  const [status, setStatus] = useState<"" | "saved" | "error">("");

  // Save by itself, shortly after the last change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setStatus("");
    const timer = setTimeout(async () => {
      const res = await fetch("/api/admin/settings", {
        method: "PUT", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card }),
      }).catch(() => null);
      setStatus(res?.ok ? "saved" : "error");
    }, 500);
    return () => clearTimeout(timer);
  }, [card]);

  const set = (patch: Partial<CardSettings>) => setCard((c) => ({ ...c, ...patch }));
  const standard: Required<CardTexts> = { heading: t.cardKicker, cta: t.cardCta, steps: t.cardSteps.join("\n"), note: t.cardSmall };
  const texts = { ...standard, ...card.texts[lang] };
  const setText = (key: keyof CardTexts, v: string) => set({ texts: { ...card.texts, [lang]: { ...card.texts[lang], [key]: v } } });
  const edited = card.names !== undefined || card.date !== undefined || Object.keys(card.texts[lang] ?? {}).length > 0;

  const content: Content = {
    names: card.names ?? site.coupleNames,
    date: card.date ?? site.weddingDate,
    heading: texts.heading, cta: texts.cta, note: texts.note, pin,
    steps: texts.steps.split("\n").map((s) => s.trim()).filter(Boolean),
  };
  const qr = useMemo(
    () => drawQr(matrix, card.qrStyle, card.qrColour ? QR_COLOURS[card.theme] : "#000000"),
    [matrix, card.qrStyle, card.qrColour, card.theme]
  );

  // Long texts: make everything a little smaller until it fits the card.
  const preview = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const key = JSON.stringify([content, card.design]);
  useLayoutEffect(() => {
    const el = preview.current?.querySelector<HTMLElement>(".qcard");
    const inner = el?.querySelector<HTMLElement>(".qcard-in");
    const body = inner?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !inner || !body) return;
    const fit = () => {
      let k = 1.04;
      do {
        k -= 0.04;
        el.style.setProperty("--k", String(k));
        const s = getComputedStyle(inner);
        const room = inner.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
        if (body.scrollHeight <= room + 1 && body.scrollWidth <= body.clientWidth + 1) break;
      } while (k > 0.4);
      setScale(k);
    };
    fit();
    let live = true;
    document.fonts.ready.then(() => live && fit());
    return () => { live = false; };
  }, [key]);

  async function downloadPng() {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qr);
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2000; // sharp at 15 cm and more
    canvas.getContext("2d")!.drawImage(img, 0, 0, 2000, 2000);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "wedding-qr.png";
    a.click();
  }

  const face = <Card card={card} content={content} qr={qr} scale={scale} />;
  const field = (name: keyof CardTexts, label: string, max: number) => (
    <label className="field"><span>{label}</span>
      <input className="input" maxLength={max} value={texts[name]} onChange={(e) => setText(name, e.target.value)} /></label>
  );

  return (
    <>
      <div className="designer no-print">
        <div className="designer-preview" ref={preview}>{face}</div>
        <div className="designer-controls">
          <fieldset className="choices">
            <legend>{t.cardDesign}</legend>
            {CARD_DESIGNS.map((d) => (
              <button key={d} type="button" className="choice" aria-pressed={d === card.design} onClick={() => set({ design: d })}>{t.designNames[d]}</button>
            ))}
          </fieldset>
          <ThemePicker value={card.theme} onChange={(theme) => set({ theme })} />
          <fieldset className="choices">
            <legend>{t.qrStyle}</legend>
            {QR_STYLES.map((s) => (
              <button key={s} type="button" className="choice" aria-pressed={s === card.qrStyle} onClick={() => set({ qrStyle: s })}>{t.qrStyleNames[s]}</button>
            ))}
            <label className="check"><input type="checkbox" checked={card.qrColour} onChange={(e) => set({ qrColour: e.target.checked })} />{t.qrInColour}</label>
          </fieldset>

          <div className="form-grid">
            <label className="field"><span>{t.fieldNames}</span>
              <input className="input" maxLength={80} value={content.names} onChange={(e) => set({ names: e.target.value })} /></label>
            <label className="field"><span>{t.fieldDate}</span>
              <input className="input" maxLength={60} value={content.date} onChange={(e) => set({ date: e.target.value })} /></label>
          </div>
          {field("heading", t.cardHeading, 80)}
          {field("cta", t.cardInvite, 120)}
          <label className="field"><span>{t.cardStepsLabel}</span>
            <textarea className="textarea" rows={3} maxLength={300} value={texts.steps} onChange={(e) => setText("steps", e.target.value)} /></label>
          {field("note", t.cardNote, 120)}
          <p className="hint">{t.cardTextHint}</p>
          {edited && (
            <button type="button" className="linkish" onClick={() => set({ names: undefined, date: undefined, texts: { ...card.texts, [lang]: {} } })}>{t.resetTexts}</button>
          )}

          <fieldset className="choices">
            <legend>{t.cardSize}</legend>
            {CARD_SIZES.map((s) => (
              <button key={s} type="button" className="choice" aria-pressed={s === card.size} onClick={() => set({ size: s })}>{t.sizeNames[s]}</button>
            ))}
          </fieldset>
          <div className="row">
            <button type="button" className="btn btn-rose" onClick={() => window.print()}>{t.printOrPdf}</button>
            <span role="status" className={status === "error" ? "error" : "saved"}>{status === "saved" ? t.savedShort : status === "error" ? t.couldntSave : ""}</span>
          </div>
        </div>
      </div>

      <section className="panel own-card no-print">
        <div dangerouslySetInnerHTML={{ __html: qr }} />
        <div>
          <h2>{t.ownCardTitle}</h2>
          <p>{t.ownCardInfo}</p>
          <div className="row">
            <button type="button" className="btn btn-rose btn-sm" onClick={downloadPng}>{t.downloadQrPng}</button>
            <a className="btn btn-light btn-sm" download="wedding-qr.svg" href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`}>{t.downloadQr}</a>
          </div>
          <ul>
            {t.ownCardTips.map((tip) => <li key={tip}>{tip}</li>)}
            {pin && <li>{t.ownCardPin(pin)}</li>}
          </ul>
        </div>
      </section>

      <div className={`print-sheet ${card.size}`} aria-hidden>
        {Array.from({ length: card.size === "sign" ? 1 : 4 }, (_, i) => <div key={i}>{face}</div>)}
      </div>
    </>
  );
}

function Card({ card, content: c, qr, scale }: { card: CardSettings; content: Content; qr: string; scale: number }) {
  return (
    <div className={`qcard qcard-${card.design}`} data-look={card.theme} style={{ "--k": scale } as React.CSSProperties}>
      {card.design === "flowers" && <><Flowers /><Flowers /></>}
      <div className="qcard-in">
        <div className="qcard-body">
          {c.heading && <p className="q-heading">{c.heading}</p>}
          {c.names && <p className="q-names">{c.names}</p>}
          {c.date && <p className="q-date">{c.date}</p>}
          <div className="q-code" dangerouslySetInnerHTML={{ __html: qr }} />
          {c.cta && <p className="q-cta">{c.cta}</p>}
          {c.steps.length > 0 && <ol className="steps">{c.steps.map((s, i) => <li key={i}><span>{s}</span></li>)}</ol>}
          {c.note && <p className="q-note">{c.note}</p>}
          {c.pin && <p className="q-pin">PIN: <b>{c.pin}</b></p>}
        </div>
      </div>
    </div>
  );
}

/** A corner bouquet in the colours of the card. */
function Flowers() {
  const petals = (n: number, rx: number, ry: number, d: number, fill: string, turn = 0) =>
    Array.from({ length: n }, (_, i) => <ellipse key={fill + i} cx="0" cy={-d} rx={rx} ry={ry} fill={fill} transform={`rotate(${(360 / n) * i + turn})`} />);
  const rose = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {petals(7, 17, 19, 21, "var(--blush)")}
      {petals(7, 17, 19, 21, "color-mix(in srgb, var(--accent) 22%, var(--blush))", 26)}
      {petals(6, 12, 14, 12, "color-mix(in srgb, var(--accent) 50%, var(--blush))", 10)}
      {petals(5, 7, 9, 5, "color-mix(in srgb, var(--rose) 55%, var(--accent))")}
      <circle r="4" fill="var(--rose)" />
    </g>
  );
  const leaf = (x: number, y: number, turn: number, s: number) => (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      <path d="M0 0C10-16 10-38 0-56C-10-38-10-16 0 0Z" fill="#8fa381" />
      <path d="M0 0C10-16 10-38 0-56Z" fill="#76906b" />
    </g>
  );
  const berry = (x: number, y: number) => <circle cx={x} cy={y} r="4.5" fill="var(--accent)" />;
  return (
    <svg className="q-flowers" viewBox="0 0 200 200" aria-hidden>
      <path d="M40 40Q110 26 172 40M40 40Q26 110 40 172" stroke="#76906b" strokeWidth="2" fill="none" />
      {leaf(96, 34, 60, 0.9)}{leaf(122, 32, 110, 0.8)}{leaf(148, 35, 70, 0.7)}{leaf(34, 96, 210, 0.9)}{leaf(32, 122, 160, 0.8)}{leaf(35, 148, 200, 0.7)}
      {leaf(70, 70, 135, 1)}{leaf(60, 78, 165, 0.9)}{leaf(78, 60, 105, 0.9)}
      {berry(172, 40)}{berry(40, 172)}{berry(160, 52)}{berry(52, 160)}
      {rose(44, 44, 1.15)}{rose(100, 26, 0.72)}{rose(26, 100, 0.72)}
    </svg>
  );
}
