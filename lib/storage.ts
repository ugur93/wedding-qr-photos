// File storage: Cloudflare R2 in production, a local ./.data folder for trying it out.
import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config, useR2 } from "./config";
import { sign } from "./auth";

export const LOCAL_DIR = path.join(process.cwd(), ".data", "files");

const CONTENT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/x-m4v": "m4v",
  "video/3gpp": "3gp",
  "audio/mp4": "m4a",
  "audio/webm": "weba",
  "audio/ogg": "ogg",
};
const EXT_TO_TYPE = Object.fromEntries(Object.entries(CONTENT_TYPES).map(([t, e]) => [e, t]));
EXT_TO_TYPE.jpeg = "image/jpeg";

export function extensionFor(contentType: string): string | null {
  return CONTENT_TYPES[contentType] ?? null;
}

export function contentTypeForKey(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_TYPE[ext] ?? "application/octet-stream";
}

/** Keys look like uploads/<uuid>.jpg or thumbs/<uuid>.jpg. Anything else is rejected. */
const KEY_RE = /^(uploads|thumbs)\/[0-9a-f-]{36}\.(jpg|png|webp|gif|heic|heif|mp4|mov|webm|m4v|3gp|m4a|weba|ogg)$/;
export function isValidKey(key: string, folder?: "uploads" | "thumbs"): boolean {
  return KEY_RE.test(key) && (!folder || key.startsWith(folder + "/"));
}

export function newKey(folder: "uploads" | "thumbs", contentType: string): string | null {
  const ext = extensionFor(contentType);
  return ext ? `${folder}/${randomUUID()}.${ext}` : null;
}

let s3: S3Client | null = null;
function client(): S3Client {
  if (!s3) {
    s3 = new S3Client({
      region: "auto",
      endpoint: `https://${config.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.r2AccessKeyId, secretAccessKey: config.r2SecretAccessKey },
    });
  }
  return s3;
}

/** A URL the browser can PUT the file to directly. */
export async function createUploadUrl(key: string, contentType: string, size: number): Promise<string> {
  if (useR2) {
    const cmd = new PutObjectCommand({
      Bucket: config.r2Bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: size, // signed, so the browser cannot send a bigger file
    });
    return getSignedUrl(client(), cmd, { expiresIn: 60 * 60 });
  }
  const expires = Date.now() + 60 * 60 * 1000;
  const token = sign(`upload:${key}:${size}:${expires}`);
  return `/api/local-upload?key=${encodeURIComponent(key)}&size=${size}&expires=${expires}&token=${token}`;
}

export function publicUrl(key: string): string {
  return useR2 ? `${config.r2PublicUrl}/${key}` : `/api/media/${key}`;
}

/** Size in bytes, or null if the file is missing. */
export async function statObject(key: string): Promise<number | null> {
  try {
    if (useR2) {
      const head = await client().send(new HeadObjectCommand({ Bucket: config.r2Bucket, Key: key }));
      return head.ContentLength ?? 0;
    }
    return (await fs.stat(path.join(LOCAL_DIR, key))).size;
  } catch {
    return null;
  }
}

export async function readObject(key: string): Promise<Readable> {
  if (useR2) {
    const res = await client().send(new GetObjectCommand({ Bucket: config.r2Bucket, Key: key }));
    return res.Body as Readable;
  }
  // Opening it first makes a missing file fail here, instead of halfway through a download.
  return (await fs.open(path.join(LOCAL_DIR, key))).createReadStream();
}

export async function deleteObject(key: string): Promise<void> {
  try {
    if (useR2) await client().send(new DeleteObjectCommand({ Bucket: config.r2Bucket, Key: key }));
    else await fs.unlink(path.join(LOCAL_DIR, key));
  } catch {
    /* already gone */
  }
}
