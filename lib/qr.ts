import QRCode from "qrcode";
import { headers } from "next/headers";
import { config } from "./config";

/** The address guests should open: SITE_URL if set, otherwise the address this page was opened on. */
export async function guestUrl(): Promise<string> {
  if (config.siteUrl) return config.siteUrl.replace(/\/+$/, "") + "/";
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/`;
}

/** One string of 0 and 1 per row, for the card designer. "Q" still scans with a small print flaw. */
export function qrMatrix(url: string): string[] {
  const { size, data } = QRCode.create(url, { errorCorrectionLevel: "Q" }).modules;
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => (data[y * size + x] ? "1" : "0")).join(""));
}

export async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2b2622", light: "#ffffff" } });
}
