"use client";
import { useEffect, useRef, useState } from "react";
import type { Post } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { useT } from "./I18n";

const PHOTO_MS = 8000;
const MAX_VIDEO_MS = 45000;
const POLL_MS = 15000;

/** Big-screen slideshow: cycles through everything, and shows new uploads next as they arrive. */
export default function Slideshow({
  initialPosts, qrSvg, title, convexUrl,
}: { initialPosts: Post[]; qrSvg: string; title: string; convexUrl: string }) {
  const t = useT();
  // Oldest first so the story plays in order; new uploads jump the queue.
  const [order, setOrder] = useState<Post[]>(() => [...initialPosts].reverse());
  const [index, setIndex] = useState(0);
  const orderRef = useRef(order);
  orderRef.current = order;
  const indexRef = useRef(index);
  indexRef.current = index;

  const refreshRef = useRef(() => {});
  useLive(convexUrl, () => refreshRef.current());
  useEffect(() => {
    const refresh = async () => {
      const res = await fetch("/api/posts", { cache: "no-store" }).catch(() => null);
      if (!res?.ok) return;
      const { posts } = (await res.json()) as { posts: Post[] };
      const known = new Set(orderRef.current.map((p) => p.id));
      const live = new Set(posts.map((p) => p.id));
      const fresh = posts.filter((p) => !known.has(p.id)).reverse();
      const kept = orderRef.current.filter((p) => live.has(p.id)); // drop anything the couple hid
      if (!fresh.length && kept.length === orderRef.current.length) return;
      const current = orderRef.current[indexRef.current];
      let at = current ? kept.findIndex((p) => p.id === current.id) : -1;
      if (at < 0) at = Math.min(indexRef.current, kept.length) - 1;
      const next = [...kept.slice(0, at + 1), ...fresh, ...kept.slice(at + 1)];
      setOrder(next);
      setIndex(Math.max(0, at));
    };
    refreshRef.current = refresh;
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, []);

  const current = order.length ? order[index % order.length] : null;
  const advance = () => setIndex((i) => (orderRef.current.length ? (i + 1) % orderRef.current.length : 0));

  // Photos advance on a timer; videos when they end (with a safety limit).
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(advance, current.type === "photo" ? PHOTO_MS : MAX_VIDEO_MS);
    return () => clearTimeout(t);
  }, [current?.id, index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preload the next photo.
  useEffect(() => {
    const next = order[(index + 1) % Math.max(order.length, 1)];
    if (next?.type === "photo") new Image().src = next.mediaUrl;
  }, [index, order]);

  // Keep the screen awake where supported.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);

  function fullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  }

  return (
    <div className="show" onClick={fullscreen}>
      {current ? (
        <div className="show-slide" key={current.id + ":" + index}>
          {(current.thumbUrl || current.type === "photo") && (
            <img className="show-bg" src={current.thumbUrl ?? current.mediaUrl} alt="" />
          )}
          {current.type === "video" ? (
            <video className="show-media" src={current.mediaUrl} autoPlay muted playsInline loop={order.length === 1} onEnded={advance} onError={advance} />
          ) : (
            <img className="show-media show-photo" src={current.mediaUrl} alt="" onError={advance} />
          )}
          <div className="show-caption">
            <div className="who">{current.guestName}</div>
            {current.message && <div className="msg">“{current.message}”</div>}
          </div>
        </div>
      ) : (
        <div className="show-empty">
          <div>
            <h1>{title}</h1>
            <p>{t.scanFirst}</p>
          </div>
        </div>
      )}
      <div className="show-title">{title}</div>
      <div className="show-qr">
        <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div>{t.scanToShare}</div>
      </div>
    </div>
  );
}
