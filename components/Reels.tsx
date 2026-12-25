"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Post } from "@/lib/types";
import { initials, timeAgo } from "@/lib/format";
import Comments from "./Comments";
import { useT } from "./I18n";
import { CloseIcon, CommentIcon, DownloadIcon, HeartIcon, SoundOffIcon, SoundOnIcon } from "./Icons";

interface Props {
  posts: Post[];
  startIndex: number;
  liked: Set<string>;
  onLike: (post: Post) => void;
  onCommentAdded: (postId: string) => void;
  onClose: () => void;
  title: string;
}

/** Full-screen, vertical swipe viewer (like Reels / TikTok), built on CSS scroll-snap. */
export default function Reels({ posts, startIndex, liked, onLike, onCommentAdded, onClose, title }: Props) {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(startIndex);
  const [muted, setMuted] = useState(true);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const commentsOpenRef = useRef(false);
  commentsOpenRef.current = commentsFor !== null;

  // Open at the tapped post.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = startIndex * el.clientHeight;
  }, [startIndex]);

  // Stop the page behind from scrolling.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // The phone's back button closes the comments, then the viewer, instead of leaving the site.
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!history.state?.reels) history.pushState({ reels: true }, "");
    const onPop = () => {
      if (commentsOpenRef.current) return setCommentsFor(null);
      closedRef.current = true; onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const requestClose = useCallback(() => {
    if (!closedRef.current) history.back();
  }, []);

  const openComments = useCallback((p: Post) => {
    if (commentsOpenRef.current) return;
    history.pushState({ reels: true, comments: true }, "");
    setCommentsFor(p.id);
  }, []);
  const closeComments = useCallback(() => {
    if (commentsOpenRef.current && history.state?.comments) history.back();
  }, []);

  const go = useCallback((delta: number) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ top: delta * el.clientHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (commentsOpenRef.current) return; // typing a comment
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(-1); }
      if (e.key === "Escape") requestClose();
      if (e.key === "m") setMuted((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, requestClose]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== active && i >= 0 && i < posts.length) setActive(i);
  }

  const commentsPost = posts.find((p) => p.id === commentsFor);

  return (
    <div className="reels" role="dialog" aria-label={t.viewer}>
      <div className="reels-top">
        <button className="icon-btn" onClick={requestClose} aria-label={t.closeViewer}><CloseIcon /></button>
        <div className="reels-title">{title}</div>
        <div className="reels-count">{active + 1} / {posts.length}</div>
      </div>
      <div className="reels-scroll" ref={scrollRef} onScroll={onScroll}>
        {posts.map((p, i) => (
          <Slide
            key={p.id}
            post={p}
            active={i === active}
            near={Math.abs(i - active) <= 2}
            muted={muted}
            setMuted={setMuted}
            liked={liked.has(p.id)}
            onLike={onLike}
            onComments={openComments}
            showSwipeHint={i === startIndex && posts.length > 1 && i < posts.length - 1}
          />
        ))}
      </div>
      {commentsPost && <Comments post={commentsPost} onClose={closeComments} onAdded={onCommentAdded} />}
    </div>
  );
}

function Slide({
  post, active, near, muted, setMuted, liked, onLike, onComments, showSwipeHint,
}: {
  post: Post; active: boolean; near: boolean; muted: boolean;
  setMuted: (fn: (m: boolean) => boolean) => void;
  liked: boolean; onLike: (p: Post) => void; onComments: (p: Post) => void; showSwipeHint: boolean;
}) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hearts, setHearts] = useState<number[]>([]);
  const [muteFlash, setMuteFlash] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const lastTap = useRef(0);
  const tapTimer = useRef<number | undefined>(undefined);

  // Play the video that is on screen, pause the rest.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) {
      v.muted = muted;
      v.play().catch(() => {
        // Browsers block autoplay with sound: fall back to muted.
        v.muted = true;
        setMuted(() => true);
        v.play().catch(() => {});
      });
    } else {
      v.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, near]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  function like() {
    setHearts((h) => [...h, Date.now()]);
    onLike(post);
  }

  // Single tap toggles sound on videos; double tap likes.
  function onTap() {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      window.clearTimeout(tapTimer.current);
      lastTap.current = 0;
      like();
      return;
    }
    lastTap.current = now;
    tapTimer.current = window.setTimeout(() => {
      if (post.type === "video") {
        setMuted((m) => !m);
        setMuteFlash(Date.now());
      }
    }, 300);
  }

  const bg = post.thumbUrl ?? (post.type === "photo" ? post.mediaUrl : null);

  return (
    <section className="slide" aria-label={t.postFrom(post.guestName)}>
      {bg && <img className="slide-bg" src={bg} alt="" aria-hidden loading="lazy" />}
      {near &&
        (post.type === "video" ? (
          <video
            ref={videoRef}
            className="slide-media"
            src={post.mediaUrl}
            poster={post.thumbUrl ?? undefined}
            playsInline
            loop
            muted
            preload={active ? "auto" : "metadata"}
          />
        ) : (
          <img className="slide-media" src={post.mediaUrl} alt={post.message || t.photoFrom(post.guestName)} />
        ))}
      <div className="slide-tap" onClick={onTap} />

      {hearts.map((h) => (
        <HeartIcon key={h} className="big-heart" />
      ))}
      {muteFlash > 0 && (
        <div className="mute-hint" key={muteFlash}>{muted ? <SoundOffIcon /> : <SoundOnIcon />}</div>
      )}
      {active && showSwipeHint && <div className="swipe-hint">{t.swipeHint} ↑</div>}

      <div className="slide-info">
        <div className="slide-who">
          <span className="avatar" aria-hidden>{initials(post.guestName)}</span>
          <span>{post.guestName} <span className="slide-when">· {timeAgo(post.createdAt, t)}</span></span>
        </div>
        {post.message && (
          <p className={`slide-msg ${expanded ? "open" : ""}`} onClick={() => setExpanded((x) => !x)}>
            {post.message}
          </p>
        )}
        {post.commentCount > 0 && (
          <button className="slide-comments" onClick={() => onComments(post)}>{t.viewAllComments(post.commentCount)}</button>
        )}
      </div>

      <div className="rail">
        <button className={`rail-btn ${liked ? "liked" : ""}`} onClick={like} aria-label={liked ? t.liked : t.like}>
          <HeartIcon />
          <span>{post.likes || t.like}</span>
        </button>
        <button className="rail-btn" onClick={() => onComments(post)} aria-label={t.commentsA11y(post.commentCount)}>
          <CommentIcon />
          <span>{post.commentCount || t.commentLabel}</span>
        </button>
        {post.type === "video" && (
          <button className="rail-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? t.soundOn : t.mute}>
            {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            <span>{muted ? t.sound : t.mute}</span>
          </button>
        )}
        <a className="rail-btn" href={post.mediaUrl} download target="_blank" rel="noopener" aria-label={t.save}>
          <DownloadIcon />
          <span>{t.save}</span>
        </a>
      </div>
    </section>
  );
}
