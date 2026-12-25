"use client";
import { useState } from "react";
import { LangSwitch, useT } from "./I18n";

export default function PinGate({
  kind, title,
}: { kind: "guest" | "slideshow" | "admin"; title?: string }) {
  const t = useT();
  const admin = kind === "admin";
  const subtitle = admin ? t.enterAdminPin : kind === "slideshow" ? t.slideshowPinSubtitle : t.pinSubtitle;
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch(admin ? "/api/admin/login" : "/api/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.reload();
      return;
    }
    setError(res?.status === 401 ? (admin ? t.wrongAdminPin : t.wrongPin) : t.somethingWrong);
    setBusy(false);
  }

  return (
    <main className="gate">
      <form className="gate-card" onSubmit={submit}>
        <h1>{title ?? (admin ? t.couplesCorner : t.slideshow)}</h1>
        <p>{subtitle}</p>
        <input
          className="input pin-input"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="••••"
          aria-label={admin ? t.adminPin : t.eventPin}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
        <div className="error" role="alert">{error}</div>
        <button className="btn btn-rose btn-block" disabled={!pin || busy}>
          {busy ? t.checking : t.continue}
        </button>
        <LangSwitch full />
      </form>
    </main>
  );
}
