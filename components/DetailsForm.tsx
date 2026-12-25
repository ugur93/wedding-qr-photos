"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteDetails, Theme } from "@/lib/config";
import { useT } from "./I18n";
import ThemePicker from "./ThemePicker";

/** The couple's names, date, greeting and colours. Changes are live as soon as they're saved. */
export default function DetailsForm({ site }: { site: SiteDetails }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(site);
  const [state, setState] = useState<"" | "saving" | "saved" | "error">("");
  const set = (patch: Partial<SiteDetails>) => { setForm((f) => ({ ...f, ...patch })); setState(""); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: form }),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    if (res?.ok) router.refresh();
  }

  if (!open) {
    return (
      <div className="panel details-line">
        <div>
          <h2>{t.detailsTitle}</h2>
          <p>{[site.coupleNames, site.weddingDate, t.themeNames[site.theme], site.thankYou && t.thankYouOn].filter(Boolean).join(" · ")}</p>
        </div>
        <button className="btn btn-rose btn-sm" onClick={() => { setForm(site); setState(""); setOpen(true); }}>{t.editDetails}</button>
      </div>
    );
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>{t.detailsTitle}</h2>
      <div className="form-grid">
        <label className="field"><span>{t.fieldNames}</span>
          <input className="input" required maxLength={80} value={form.coupleNames} onChange={(e) => set({ coupleNames: e.target.value })} /></label>
        <label className="field"><span>{t.fieldDate}</span>
          <input className="input" maxLength={60} value={form.weddingDate} onChange={(e) => set({ weddingDate: e.target.value })} /></label>
      </div>
      <label className="field"><span>{t.fieldWelcome}</span>
        <textarea className="textarea" maxLength={300} placeholder={t.welcomeDefault} value={form.welcomeMessage} onChange={(e) => set({ welcomeMessage: e.target.value })} />
        <small>{t.fieldWelcomeHint}</small></label>
      <ThemePicker value={form.theme} onChange={(theme: Theme) => set({ theme })} />
      <label className="check">
        <input type="checkbox" checked={form.requireApproval} onChange={(e) => set({ requireApproval: e.target.checked })} />
        {t.fieldApproval}
      </label>
      <label className="check">
        <input type="checkbox" checked={form.thankYou} onChange={(e) => set({ thankYou: e.target.checked })} />
        {t.fieldThankYou}
      </label>
      {form.thankYou && (
        <label className="field"><span>{t.fieldThankYouMessage}</span>
          <textarea className="textarea" maxLength={500} placeholder={t.thankYouDefault} value={form.thankYouMessage} onChange={(e) => set({ thankYouMessage: e.target.value })} />
          <small>{t.fieldThankYouHint}</small></label>
      )}
      <div className="row">
        <button className="btn btn-rose btn-sm" disabled={state === "saving"}>{t.saveChanges}</button>
        <button type="button" className="btn btn-light btn-sm" onClick={() => setOpen(false)}>{t.close}</button>
        <span role="status" className={state === "error" ? "error" : "saved"}>{state === "saved" ? t.savedLive : state === "error" ? t.couldntSave : ""}</span>
      </div>
    </form>
  );
}
