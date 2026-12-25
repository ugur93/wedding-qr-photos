"use client";
// Browser-only helpers: shrink photos, grab a video frame for the thumbnail, upload with progress and retries.

const MAX_PHOTO_SIDE = 2560;
const THUMB_SIDE = 480;

const TYPE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  heic: "image/heic", heif: "image/heif", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  m4v: "video/x-m4v", "3gp": "video/3gpp",
};

/** Some phones send an empty or odd type; fall back to the file extension. */
export function fileType(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.type && file.type !== "application/octet-stream") {
    return file.type === "image/jpg" ? "image/jpeg" : file.type;
  }
  return TYPE_BY_EXT[ext] ?? "";
}

export const isVideoFile = (f: File) => fileType(f).startsWith("video/");

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", quality)
  );
}

function drawScaled(src: CanvasImageSource, w: number, h: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export interface PreparedMedia {
  main: Blob;
  mainType: string;
  thumb: Blob | null;
  width: number | null;
  height: number | null;
}

/** Photos: resize to max 2560px JPEG (also turns iPhone HEIC into JPEG where the browser can read it). */
async function preparePhoto(file: File): Promise<PreparedMedia> {
  const type = fileType(file);
  if (type === "image/gif") return { main: file, mainType: type, thumb: null, width: null, height: null };
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const big = drawScaled(bmp, bmp.width, bmp.height, MAX_PHOTO_SIDE);
    const small = drawScaled(bmp, bmp.width, bmp.height, THUMB_SIDE);
    const [main, thumb] = await Promise.all([canvasToBlob(big, 0.86), canvasToBlob(small, 0.75)]);
    bmp.close();
    // Keep the original if it was already smaller (e.g. a small PNG).
    const useOriginal = file.size < main.size && type !== "image/heic" && type !== "image/heif";
    return {
      main: useOriginal ? file : main,
      mainType: useOriginal ? type : "image/jpeg",
      thumb,
      width: big.width,
      height: big.height,
    };
  } catch {
    return { main: file, mainType: type, thumb: null, width: null, height: null };
  }
}

/** Videos: upload as-is, plus a still frame for the grid and the loading poster. */
async function prepareVideo(file: File): Promise<PreparedMedia> {
  const base: PreparedMedia = { main: file, mainType: fileType(file), thumb: null, width: null, height: null };
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await withTimeout(new Promise((res, rej) => { video.onloadeddata = res; video.onerror = rej; }), 8000);
    base.width = video.videoWidth || null;
    base.height = video.videoHeight || null;
    video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
    await withTimeout(new Promise((res) => (video.onseeked = res)), 5000);
    const canvas = drawScaled(video, video.videoWidth, video.videoHeight, THUMB_SIDE * 2);
    base.thumb = await canvasToBlob(canvas, 0.75);
  } catch {
    /* no thumbnail – the feed still works */
  } finally {
    URL.revokeObjectURL(url);
  }
  return base;
}

export const prepareMedia = (file: File) => (isVideoFile(file) ? prepareVideo(file) : preparePhoto(file));

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

async function getUploadUrl(blob: Blob, contentType: string, kind: "media" | "thumb") {
  const res = await fetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType, size: blob.size, kind }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new FatalError(data.error || "Upload refused");
  return data as { key: string; url: string };
}

class FatalError extends Error {}

function putWithProgress(url: string, blob: Blob, contentType: string, onProgress: (f: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(blob);
  });
}

/** Upload one blob, retrying up to 4 times (venue Wi-Fi is often flaky). Returns the storage key. */
export async function uploadBlob(
  blob: Blob, contentType: string, kind: "media" | "thumb", onProgress: (f: number) => void = () => {}
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { key, url } = await getUploadUrl(blob, contentType, kind);
      await putWithProgress(url, blob, contentType, onProgress);
      return key;
    } catch (e) {
      if (e instanceof FatalError) throw e;
      onProgress(0);
      if (attempt < 4) await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
  throw new Error("Upload failed – check your connection and try again");
}

export async function createPost(body: {
  guestName: string; message: string; mediaKey: string; thumbKey: string | null; width: number | null; height: number | null;
}) {
  const res = await fetch("/api/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not save your post");
  return data.post;
}
