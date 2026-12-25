"use client";
import type { Theme } from "@/lib/config";
import { useT } from "./I18n";

export default function ThemePicker({ value, onChange }: { value: Theme; onChange: (t: Theme) => void }) {
  const t = useT();
  return (
    <fieldset className="choices">
      <legend>{t.colours}</legend>
      {(Object.keys(t.themeNames) as Theme[]).map((k) => (
        <button key={k} type="button" className="choice" aria-pressed={k === value} onClick={() => onChange(k)}>
          <span className="swatch" data-look={k} />{t.themeNames[k]}
        </button>
      ))}
    </fieldset>
  );
}
