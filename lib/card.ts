// The printable card: its designs, and the QR code drawn in different styles.
import type { Theme } from "./config";
import type { Lang } from "./i18n";

export const CARD_DESIGNS = ["classic", "flowers", "arch", "bold", "frame"] as const;
export const CARD_SIZES = ["cards", "sign"] as const; // four per A4 page, or one that fills it
export const QR_STYLES = ["square", "rounded", "dots"] as const;
export type CardDesign = (typeof CARD_DESIGNS)[number];
export type CardSize = (typeof CARD_SIZES)[number];
export type QrStyle = (typeof QR_STYLES)[number];

/** Missing = the standard text in that language. Empty = left out. */
export type CardTexts = Partial<Record<"heading" | "cta" | "steps" | "note", string>>;
export interface CardSettings {
  design: CardDesign;
  theme: Theme;
  size: CardSize;
  qrStyle: QrStyle;
  qrColour: boolean; // in the colour of the design instead of black
  names?: string; // missing = as on the website
  date?: string;
  texts: Partial<Record<Lang, CardTexts>>;
}

/** Dark enough on white for every scanner. The same values as --rose in globals.css. */
export const QR_COLOURS: Record<Theme, string> = { rose: "#8a1538", sage: "#2f5233", sky: "#1f3f86", apricot: "#a13c17" };

/** `matrix`: one string of 0 and 1 per row. Includes the white border scanners need. */
export function drawQr(matrix: string[], style: QrStyle, colour: string): string {
  const n = matrix.length, border = 4, full = n + border * 2;
  const dark = (x: number, y: number) => matrix[y]?.[x] === "1";
  const inEye = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  let shapes = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!dark(x, y) || (style !== "square" && inEye(x, y))) continue;
      if (style === "square") {
        let w = 1;
        while (dark(x + w, y)) w++;
        shapes += `<path d="M${x} ${y}h${w}v1h-${w}z"/>`;
        x += w - 1;
      } else if (style === "dots") {
        shapes += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r=".46"/>`;
      } else {
        // Round only the corners that have no neighbour, so touching squares flow together.
        const [t, r, b, l] = [dark(x, y - 1), dark(x + 1, y), dark(x, y + 1), dark(x - 1, y)];
        const [tl, tr, br, bl] = [t || l, t || r, b || r, b || l].map((joined) => (joined ? 0 : 0.5));
        shapes += `<path d="M${x + tl} ${y}H${x + 1 - tr}q${tr} 0 ${tr} ${tr}V${y + 1 - br}q0 ${br} ${-br} ${br}H${x + bl}q${-bl} 0 ${-bl} ${-bl}V${y + tl}q0 ${-tl} ${tl} ${-tl}z"/>`;
      }
    }
  }
  if (style !== "square") {
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      shapes += `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.7" fill="none" stroke="${colour}"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9"/>`;
    }
  }
  const edges = style === "square" ? ' shape-rendering="crispEdges"' : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 ${full} ${full}"><path fill="#fff" d="M0 0h${full}v${full}H0z"/><g transform="translate(${border} ${border})" fill="${colour}"${edges}>${shapes}</g></svg>`;
}
