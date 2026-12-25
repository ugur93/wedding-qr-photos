"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Comment, Post } from "@/lib/types";
import { initials, timeAgo } from "@/lib/format";
import { useT } from "./I18n";

const NAME_KEY = "wq_name"; // shared with the upload sheet

/** Comments on one post, like Instagram: the message on top, then comments, then a box to add one. */
export default function Comments({
  post, onClose, onAdded,
}: { post: Post; onClose: () => void; onAdded: (postId: string) => void }) {
  const t = useT();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const url = `/api/posts/${post.id}/comments`;

  useEffect(() => {
    const saved = localStorage.getItem(NAME_KEY) ?? "";
    setName(saved);
    setEditingName(!saved);
  }, []);

  // Load, and load again when someone else has commented (or a comment was removed).
  const shown = useRef(-1);
  shown.current = comments?.length ?? -1;
  useEffect(() => {
    if (shown.current === post.commentCount) return;
    let alive = true;
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => alive && setComments(d.comments))
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [url, post.commentCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // iPhones draw the keyboard over the page: keep the sheet inside the part that is still visible.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      const el = backdropRef.current;
      if (!el) return;
      el.style.top = `${vv.offsetTop}px`;
      el.style.height = `${vv.height}px`;
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const guestName = name.trim();
    if (!text.trim() || sending) return;
    if (!guestName) {
      setEditingName(true);
      setError(t.nameFirst);
      return;
    }
    localStorage.setItem(NAME_KEY, guestName);
    setSending(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestName, text }),
      });
      if (!res.ok) throw new Error();
      const { comment } = (await res.json()) as { comment: Comment };
      setComments((list) => [...(list ?? []), comment]);
      setText("");
      setEditingName(false);
      onAdded(post.id);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
    } catch {
      setError(t.couldntSendComment);
    } finally {
      setSending(false);
    }
  }

  return createPortal(
    <div className="backdrop comments-backdrop" ref={backdropRef} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet comments" role="dialog" aria-modal aria-label={t.comments}>
        <div className="sheet-head">
          <h2>{t.comments}</h2>
          <button className="close-x" onClick={onClose} aria-label={t.close}>×</button>
        </div>
        <div className="comments-list" ref={listRef}>
          {post.message && <Row name={post.guestName} text={post.message} when={timeAgo(post.createdAt, t)} caption />}
          {comments?.map((c) => <Row key={c.id} name={c.guestName} text={c.text} when={timeAgo(c.createdAt, t)} />)}
          {!comments?.length && (
            <p className="comments-empty">{failed ? t.couldntLoadComments : comments ? t.noComments : t.loading}</p>
          )}
        </div>
        <form className="comments-form" onSubmit={send}>
          {editingName ? (
            <input
              className="input" placeholder={`${t.yourName} (${t.namePlaceholder})`} aria-label={t.yourName}
              maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
            />
          ) : (
            <p className="posting-as">
              {t.commentingAs} <b>{name}</b> ·{" "}
              <button type="button" className="linkish" onClick={() => setEditingName(true)}>{t.change}</button>
            </p>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="comments-row">
            <input
              className="input" placeholder={t.addComment} aria-label={t.addComment} maxLength={500}
              autoComplete="off" enterKeyHint="send" value={text} onChange={(e) => setText(e.target.value)}
            />
            <button className="comments-post" disabled={!text.trim() || sending}>{t.post}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function Row({ name, text, when, caption }: { name: string; text: string; when: string; caption?: boolean }) {
  return (
    <div className={`comment ${caption ? "caption" : ""}`}>
      <span className="avatar" aria-hidden>{initials(name)}</span>
      <div>
        <div className="comment-text"><b>{name}</b> {text}</div>
        <small>{when}</small>
      </div>
    </div>
  );
}
