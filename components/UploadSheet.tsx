"use client";
import { useEffect, useRef, useState } from "react";
import type { PublicConfig } from "@/lib/config";
import { createPost, fileType, isVideoFile, prepareMedia, uploadBlob } from "@/lib/clientUpload";
import type { Kind } from "@/lib/i18n/en";
import { useT } from "./I18n";
import { CameraIcon, GalleryIcon, HeartIcon } from "./Icons";

type Status = "ready" | "preparing" | "uploading" | "done" | "error";
interface Item {
  id: string;
  file: File;
  preview: string;
  isVideo: boolean;
  message: string;
  status: Status;
  progress: number;
  /** Too big / wrong type: retrying won't help. */
  problem?: "type" | "size";
}

const kindOf = (list: Item[]): Kind =>
  list.every((i) => !i.isVideo) ? "photo" : list.every((i) => i.isVideo) ? "video" : "mixed";

const NAME_KEY = "wq_name";
const MAX_FILES = 20;
const SUPPORTED = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|quicktime|webm|x-m4v|3gpp))$/;

export default function UploadSheet({
  cfg, onClose, onUploaded, onViewGallery,
}: { cfg: PublicConfig; onClose: () => void; onUploaded: () => void; onViewGallery: () => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [notice, setNotice] = useState("");
  const galleryRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(NAME_KEY) ?? "";
    setName(saved);
    setEditingName(!saved);
  }, []);

  // Free preview memory when the sheet closes.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  // Warn before leaving the page mid-upload.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setNotice("");
    const room = MAX_FILES - items.length;
    const picked = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > room) setNotice(t.maxFilesRest(MAX_FILES));

    const added: Item[] = picked.map((file) => {
      const type = fileType(file);
      const isVideo = isVideoFile(file);
      const limit = (isVideo ? cfg.maxVideoMb : cfg.maxImageMb) * 1024 * 1024;
      let problem: Item["problem"];
      if (!SUPPORTED.test(type)) problem = "type";
      else if (file.size > limit) problem = "size";
      return {
        id: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
        isVideo,
        message: "",
        status: problem ? "error" : "ready",
        progress: 0,
        problem,
      };
    });
    setItems((list) => [...list, ...added]);
  }

  function remove(id: string) {
    setItems((list) => {
      const it = list.find((i) => i.id === id);
      if (it) URL.revokeObjectURL(it.preview);
      return list.filter((i) => i.id !== id);
    });
  }

  function saveName(v: string) {
    setName(v);
    localStorage.setItem(NAME_KEY, v.trim());
  }

  async function share() {
    const guestName = name.trim();
    if (!guestName) {
      setEditingName(true);
      setNotice(t.nameFirst);
      setTimeout(() => nameRef.current?.focus()); // scrolls up to it when many photos are picked
      return;
    }
    localStorage.setItem(NAME_KEY, guestName);
    setEditingName(false);
    setNotice("");
    setBusy(true);

    // Upload one at a time: kinder to busy venue Wi-Fi, and each finished one is safe.
    const queue = items.filter((i) => i.status === "ready" || (i.status === "error" && !i.problem));
    let failures = 0;
    for (const item of queue) {
      try {
        update(item.id, { status: "preparing", progress: 0 });
        const media = await prepareMedia(item.file);
        update(item.id, { status: "uploading" });
        let thumbKey: string | null = null;
        if (media.thumb) {
          thumbKey = await uploadBlob(media.thumb, "image/jpeg", "thumb").catch(() => null);
        }
        const mediaKey = await uploadBlob(media.main, media.mainType, "media", (f) =>
          update(item.id, { progress: f })
        );
        const current = itemsRef.current.find((i) => i.id === item.id);
        await createPost({
          guestName,
          message: current?.message ?? item.message,
          mediaKey,
          thumbKey,
          width: media.width,
          height: media.height,
        });
        update(item.id, { status: "done", progress: 1 });
      } catch {
        failures++;
        update(item.id, { status: "error" });
      }
    }
    setBusy(false);
    onUploaded();
    const permanent = itemsRef.current.filter((i) => i.problem).length;
    if (failures === 0 && permanent === 0) setFinished(true);
  }

  // The phone's back button closes this sheet instead of leaving the site, and nothing picked is lost by accident.
  const unsent = !finished && items.some((i) => i.status !== "done");
  const canClose = () =>
    busy ? confirm(t.closeWhileUploading) : !unsent || confirm(t.discardPicked);
  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!history.state?.upload) history.pushState({ upload: true }, "");
    const onPop = () => {
      if (canCloseRef.current()) onCloseRef.current();
      else history.pushState({ upload: true }, "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const close = () => history.back();
  function viewGallery() {
    history.replaceState({ reels: true }, ""); // the viewer takes over this step of the back button
    onViewGallery();
  }

  const doneCount = items.filter((i) => i.status === "done").length;
  const toSend = items.filter((i) => i.status === "ready" || (i.status === "error" && !i.problem));

  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" aria-label={t.shareCta}>
        <div className="sheet-head">
          <h2>{finished ? t.thankYou : t.shareMoment}</h2>
          <button className="close-x" onClick={close} aria-label={t.close}>×</button>
        </div>

        {finished ? (
          <div className="success">
            <HeartIcon className="success-icon" />
            <p>
              {t.sharedDone(doneCount, kindOf(items.filter((i) => i.status === "done")))}
              {cfg.requireApproval ? t.afterApproval : ""}
            </p>
            <div className="hero-actions">
              <button className="btn btn-rose" onClick={() => { setItems([]); setFinished(false); }}>{t.shareMore}</button>
              {!cfg.requireApproval && <button className="btn btn-light" onClick={viewGallery}>{t.seeInGallery}</button>}
            </div>
          </div>
        ) : (
          <>
            {items.length === 0 && (
              <ol className="steps">{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            )}
            {editingName ? (
              <label className="field">
                <span>{t.yourName}</span>
                <input
                  ref={nameRef}
                  className="input"
                  placeholder={t.namePlaceholder}
                  maxLength={60}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => saveName(e.target.value)}
                />
              </label>
            ) : (
              <p className="posting-as">
                {t.sharingAs} <b>{name}</b> ·{" "}
                <button className="linkish" onClick={() => setEditingName(true)} disabled={busy}>{t.change}</button>
              </p>
            )}

            {!busy && (
              <div className="pickers">
                <button className="picker" onClick={() => galleryRef.current?.click()}>
                  <GalleryIcon />
                  {t.fromGallery}
                  <small>{t.photosAndVideos}</small>
                </button>
                <button className="picker" onClick={() => cameraRef.current?.click()}>
                  <CameraIcon />
                  {t.useCamera}
                  <small>{t.takeOneNow}</small>
                </button>
              </div>
            )}
            <input
              ref={galleryRef}
              className="hidden-input"
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
            />
            <input
              ref={cameraRef}
              className="hidden-input"
              type="file"
              accept="image/*,video/*"
              capture="environment"
              onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
            />

            {items.length > 0 && (
              <div className="items">
                {items.map((it) => (
                  <div className="item" key={it.id}>
                    {it.isVideo ? (
                      <video className="item-prev" src={it.preview + "#t=0.1"} muted playsInline preload="metadata" />
                    ) : (
                      <img className="item-prev" src={it.preview} alt="" />
                    )}
                    {it.isVideo && <span className="item-video-tag">{t.videoTag}</span>}
                    <textarea
                      className="textarea"
                      placeholder={t.messagePlaceholder}
                      aria-label={t.messageLabel}
                      maxLength={500}
                      value={it.message}
                      disabled={it.status === "done"}
                      onChange={(e) => update(it.id, { message: e.target.value })}
                    />
                    {!busy && it.status !== "done" && (
                      <button className="item-remove" onClick={() => remove(it.id)} aria-label={t.remove}>×</button>
                    )}
                    {(it.status === "uploading" || it.status === "preparing") && (
                      <div className="progress"><div style={{ width: `${Math.round(it.progress * 100)}%` }} /></div>
                    )}
                    {it.status !== "ready" && (
                      <div className={`item-status ${it.status === "error" ? "err" : it.status === "done" ? "done" : ""}`}>
                        <span>
                          {it.status === "preparing" && t.preparing}
                          {it.status === "uploading" && t.uploadingPct(Math.round(it.progress * 100))}
                          {it.status === "done" && t.shared}
                          {it.status === "error" &&
                            (it.problem === "type" ? t.unsupportedType
                              : it.problem === "size" ? t.tooBig(it.isVideo ? cfg.maxVideoMb : cfg.maxImageMb)
                              : t.uploadFailed)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className={items.length > 0 ? "send-bar" : ""}>
            {notice && <p className="error" role="alert">{notice}</p>}
            {items.length > 0 && (
              <button className="btn btn-rose btn-block" onClick={share} disabled={busy || toSend.length === 0}>
                {busy
                  ? t.sharingKeepOpen
                  : items.some((i) => i.status === "error" && !i.problem)
                    ? t.tryAgainN(toSend.length)
                    : t.shareN(toSend.length, kindOf(toSend))}
              </button>
            )}
            </div>
            <p className="note">
              {t.uploadNote(cfg.maxVideoMb)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
