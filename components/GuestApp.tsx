"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicConfig } from "@/lib/config";
import type { Post } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import Reels from "./Reels";
import UploadSheet from "./UploadSheet";
import { LangSwitch, useT } from "./I18n";
import { CameraIcon, ChatIcon, PlayIcon, PlusIcon } from "./Icons";

const LIKED_KEY = "wq_liked";
const POLL_MS = 20000;

const sameOrder = (a: Post[], b: Post[]) => a.length === b.length && a.every((p, i) => p.id === b[i].id);

export default function GuestApp({ cfg, initialPosts }: { cfg: PublicConfig; initialPosts: Post[] }) {
  const t = useT();
  const [posts, setPosts] = useState(initialPosts);
  const [waiting, setWaiting] = useState<Post[] | null>(null); // newer list held back while swiping
  const [reelsAt, setReelsAt] = useState<number | null>(null);
  const [reelsKey, setReelsKey] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(new Set());

  // The floating button only appears once the big one has scrolled away.
  const actionsRef = useRef<HTMLDivElement>(null);
  const [actionsVisible, setActionsVisible] = useState(true);
  useEffect(() => {
    if (!actionsRef.current) return;
    const io = new IntersectionObserver(([e]) => setActionsVisible(e.isIntersecting));
    io.observe(actionsRef.current);
    return () => io.disconnect();
  }, []);

  const postsRef = useRef(posts);
  postsRef.current = posts;
  const reelsOpenRef = useRef(false);
  reelsOpenRef.current = reelsAt !== null;

  useEffect(() => {
    try {
      setLiked(new Set(JSON.parse(localStorage.getItem(LIKED_KEY) ?? "[]")));
    } catch { /* ignore */ }
  }, []);

  const refresh = useCallback(async (force = false) => {
    const res = await fetch("/api/posts", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const { posts: fresh } = (await res.json()) as { posts: Post[] };
    // While someone is swiping, don't shift the posts under their finger; offer a button instead.
    if (!force && reelsOpenRef.current && !sameOrder(fresh, postsRef.current)) {
      setWaiting(fresh);
      // Likes and comment counts can change without moving anything.
      const byId = new Map(fresh.map((p) => [p.id, p]));
      setPosts((list) => list.map((p) => byId.get(p.id) ?? p));
    } else {
      setPosts(fresh);
      setWaiting(null);
    }
  }, []);

  useLive(cfg.convexUrl, () => !document.hidden && refresh());

  useEffect(() => {
    const t = setInterval(() => !document.hidden && refresh(), POLL_MS);
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  const onLike = useCallback((post: Post) => {
    if (liked.has(post.id)) return;
    const next = new Set(liked).add(post.id);
    setLiked(next);
    localStorage.setItem(LIKED_KEY, JSON.stringify([...next]));
    setPosts((list) => list.map((p) => (p.id === post.id ? { ...p, likes: p.likes + 1 } : p)));
    fetch(`/api/posts/${post.id}/like`, { method: "POST" }).catch(() => {});
  }, [liked]);

  const onCommentAdded = useCallback((postId: string) => {
    const bump = (list: Post[]) =>
      list.map((p) => (p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p));
    setPosts(bump);
    setWaiting((w) => w && bump(w));
  }, []);

  const closeReels = useCallback(() => {
    setReelsAt(null);
    setWaiting((w) => {
      if (w) setPosts(w);
      return null;
    });
  }, []);

  function showWaiting() {
    if (!waiting) return;
    setPosts(waiting);
    setWaiting(null);
    setReelsAt(0);
    setReelsKey((k) => k + 1);
  }

  const newCount = waiting ? waiting.filter((p) => !posts.some((q) => q.id === p.id)).length : 0;

  return (
    <main className="home">
      <header className={`hero ${cfg.coverImageUrl ? "has-cover" : ""}`}>
        {cfg.coverImageUrl && (
          <>
            <img className="hero-cover" src={cfg.coverImageUrl} alt="" />
            <div className="hero-shade" />
          </>
        )}
        <div className="topbar">
          <span>{t.kicker}</span>
          <LangSwitch />
        </div>
        <div className="hero-body">
          <div className="hero-text">
            <h1>{cfg.coupleNames}</h1>
            {cfg.weddingDate && <p className="hero-date">{cfg.weddingDate}</p>}
            <p className="hero-msg">{cfg.welcomeMessage || t.welcomeDefault}</p>
            <div className="hero-actions" ref={actionsRef}>
              <button className="btn btn-rose" onClick={() => setUploadOpen(true)}>
                <PlusIcon className="" /> {t.shareCta}
              </button>
              {posts.length > 0 && (
                <button className="btn btn-light" onClick={() => setReelsAt(0)}>
                  <PlayIcon className="" /> {t.watchAll(posts.length)}
                </button>
              )}
            </div>
          </div>
          {!cfg.coverImageUrl && (
            // The newest photos as a stack of prints; empty ones invite the first guests to fill them.
            <div className="prints" aria-hidden>
              {[1, 2, 0].map((i) => {
                const p = posts[i];
                const src = p && (p.thumbUrl ?? (p.type === "photo" ? p.mediaUrl : null));
                return (
                  <div key={i} className={`print print-${i}`} onClick={() => (p ? setReelsAt(i) : setUploadOpen(true))}>
                    {src ? <img src={src} alt="" /> : <CameraIcon />}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {posts.length > 0 ? (
        <>
          <h2 className="gallery-title">{t.momentsShared(posts.length)}</h2>
          <div className="grid">
            {posts.map((p, i) => (
              <button key={p.id} className="tile" onClick={() => setReelsAt(i)} aria-label={t.postFrom(p.guestName)}>
                {p.thumbUrl || p.type === "photo" ? (
                  <img src={p.thumbUrl ?? p.mediaUrl} alt="" loading="lazy" />
                ) : (
                  <video src={p.mediaUrl + "#t=0.1"} muted playsInline preload="metadata" />
                )}
                {p.type === "video" && <PlayIcon className="tile-badge" />}
                {p.commentCount > 0 && <span className="tile-msg"><ChatIcon />{p.commentCount}</span>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="empty">
          <p>{t.emptyGallery}</p>
        </div>
      )}

      {reelsAt === null && !uploadOpen && !actionsVisible && (
        <button className="btn btn-rose fab" onClick={() => setUploadOpen(true)}>
          <PlusIcon className="" /> {t.share}
        </button>
      )}

      {reelsAt !== null && posts.length > 0 && (
        <Reels
          key={reelsKey}
          posts={posts}
          startIndex={Math.min(reelsAt, posts.length - 1)}
          liked={liked}
          onLike={onLike}
          onCommentAdded={onCommentAdded}
          onClose={closeReels}
          title={cfg.coupleNames}
        />
      )}
      {reelsAt !== null && newCount > 0 && (
        <button className="new-pill" onClick={showWaiting}>{t.newMoments(newCount)}</button>
      )}

      {uploadOpen && (
        <UploadSheet
          cfg={cfg}
          onClose={() => setUploadOpen(false)}
          onUploaded={() => refresh(true)}
          onViewGallery={() => { setUploadOpen(false); setReelsAt(0); }}
        />
      )}
    </main>
  );
}
