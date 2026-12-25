"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Comment, Post, PostStatus } from "@/lib/types";
import { formatBytes, timeAgo } from "@/lib/format";
import type { SiteDetails } from "@/lib/config";
import DetailsForm from "./DetailsForm";
import { LangSwitch, useT } from "./I18n";

type AdminPost = Post & { size: number };
type Filter = "all" | PostStatus;
interface Part { part: number; count: number; bytes: number }

export default function AdminPanel({
  site, guestUrl, eventPin, demoMode, defaultAdminPin,
}: {
  site: SiteDetails; guestUrl: string; eventPin: string;
  demoMode: boolean; defaultAdminPin: boolean;
}) {
  const t = useT();
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>(site.requireApproval ? "pending" : "all");
  const [parts, setParts] = useState<Part[] | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/posts", { cache: "no-store" });
    if (res.status === 401) return window.location.reload();
    const data = await res.json();
    setPosts(data.posts);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  /** Send a change; if it didn't go through, say so and show the real state again. */
  async function save(url: string, init: RequestInit) {
    const res = await fetch(url, init).catch(() => null);
    if (res?.ok) return true;
    alert(t.couldntSave);
    load().catch(() => {});
    return false;
  }

  async function setStatus(id: string, status: PostStatus) {
    setPosts((list) => list.map((p) => (p.id === id ? { ...p, status } : p)));
    await save(`/api/admin/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  }

  async function remove(p: AdminPost) {
    if (!confirm(t.confirmDelete(p.guestName))) return;
    setPosts((list) => list.filter((x) => x.id !== p.id));
    await save(`/api/admin/posts/${p.id}`, { method: "DELETE" });
  }

  async function loadParts() {
    const res = await fetch("/api/admin/download?list=1");
    setParts((await res.json()).parts);
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  const stats = useMemo(() => ({
    photos: posts.filter((p) => p.type === "photo").length,
    videos: posts.filter((p) => p.type === "video").length,
    pending: posts.filter((p) => p.status === "pending").length,
    hidden: posts.filter((p) => p.status === "hidden").length,
    guests: new Set(posts.map((p) => p.guestName.trim().toLowerCase())).size,
    bytes: posts.reduce((s, p) => s + p.size, 0),
  }), [posts]);

  const shown = filter === "all" ? posts : posts.filter((p) => p.status === filter);

  return (
    <main className="admin">
      <div className="admin-head">
        <h1>{site.coupleNames} · {t.admin}</h1>
        <div className="row">
          <LangSwitch />
          <a className="btn btn-light btn-sm" href="/" target="_blank">{t.guestPage}</a>
          <a className="btn btn-light btn-sm" href="/slideshow" target="_blank">{t.slideshow}</a>
          <a className="btn btn-light btn-sm" href="/admin/qr">{t.qrCards}</a>
          <button className="btn btn-ghost btn-sm" onClick={logout}>{t.logOut}</button>
        </div>
      </div>

      {(demoMode || defaultAdminPin) && (
        <div className="panel" style={{ background: "#fff8e6", borderColor: "#f0dca8" }}>
          {demoMode && <p style={{ margin: "0 0 6px" }}>⚠️ {t.localMode}</p>}
          {defaultAdminPin && <p style={{ margin: 0 }}>⚠️ {t.defaultPinWarning}</p>}
        </div>
      )}

      <div className="stats">
        <div className="stat"><b>{stats.photos}</b><span>{t.statPhotos}</span></div>
        <div className="stat"><b>{stats.videos}</b><span>{t.statVideos}</span></div>
        <div className="stat"><b>{stats.guests}</b><span>{t.statGuests}</span></div>
        <div className="stat"><b>{formatBytes(stats.bytes)}</b><span>{t.statStorage}</span></div>
        <div className="stat"><b>{stats.pending}</b><span>{t.statToApprove}</span></div>
      </div>

      <DetailsForm site={site} />

      <div className="panel">
        <h2>{t.guestLink}</h2>
        <div className="qr-url"><a href={guestUrl} target="_blank">{guestUrl}</a></div>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: "8px 0 0" }}>
          {eventPin ? t.guestsNeedPin(eventPin) : t.anyoneWithLink}{" "}
          {site.requireApproval ? t.uploadsWait : t.uploadsDirect}
        </p>
      </div>

      <div className="panel">
        <h2>{t.downloadTitle}</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 0 }}>
          {t.downloadInfo}
        </p>
        <div className="row">
          {parts === null ? (
            <button className="btn btn-sm" onClick={loadParts}>{t.prepareDownload}</button>
          ) : parts.length === 0 ? (
            <span>{t.nothingToDownload}</span>
          ) : (
            parts.map((p) => (
              <a key={p.part} className="btn btn-sm" href={`/api/admin/download?part=${p.part}`}>
                {parts.length > 1 ? t.part(p.part) : t.downloadZip}: {t.files(p.count)} · {formatBytes(p.bytes)}
              </a>
            ))
          )}
          <a className="btn btn-light btn-sm" href="/api/admin/download?guestbook=1">{t.messagesCsv}</a>
        </div>
      </div>

      <div className="tabs">
        {(["all", "pending", "approved", "hidden"] as Filter[]).map((f) => (
          <button key={f} className={`tab ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? t.filterAll(posts.length) : f === "pending" ? t.filterPending(stats.pending) : f === "hidden" ? t.filterHidden(stats.hidden) : t.filterVisible(posts.length - stats.pending - stats.hidden)}
          </button>
        ))}
      </div>

      {loading ? (
        <p>{t.loading}</p>
      ) : shown.length === 0 ? (
        <p className="empty">{t.nothingHere}</p>
      ) : (
        <div className="admin-grid">
          {shown.map((p) => (
            <div className="card" key={p.id}>
              <a className="card-media" href={p.mediaUrl} target="_blank">
                {p.thumbUrl || p.type === "photo" ? (
                  <img src={p.thumbUrl ?? p.mediaUrl} alt="" loading="lazy" />
                ) : (
                  <video src={p.mediaUrl + "#t=0.1"} muted preload="metadata" />
                )}
              </a>
              <div className="card-body">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <b>{p.guestName}</b>
                  <span className={`badge badge-${p.status}`}>{p.status === "approved" ? t.badgeVisible : p.status === "pending" ? t.badgePending : t.badgeHidden}</span>
                </div>
                <small style={{ color: "var(--muted)" }}>
                  {p.type === "video" ? t.video : t.photo} · {formatBytes(p.size)} · {timeAgo(p.createdAt, t)} · ❤️ {p.likes}
                </small>
                {p.message && <div className="card-msg">{p.message}</div>}
                {p.commentCount > 0 && (
                  <button
                    className="linkish card-comments-toggle"
                    aria-expanded={openComments === p.id}
                    onClick={() => setOpenComments((c) => (c === p.id ? null : p.id))}
                  >
                    {t.commentsN(p.commentCount)}
                  </button>
                )}
                {openComments === p.id && p.commentCount > 0 && (
                  <CardComments
                    postId={p.id}
                    remove={(id) => save(`/api/admin/comments/${id}`, { method: "DELETE" })}
                    onRemoved={() => setPosts((l) => l.map((x) => (x.id === p.id ? { ...x, commentCount: x.commentCount - 1 } : x)))}
                  />
                )}
                <div className="card-actions">
                  {p.status !== "approved" && (
                    <button className="btn btn-sm" onClick={() => setStatus(p.id, "approved")}>
                      {p.status === "pending" ? t.approve : t.show}
                    </button>
                  )}
                  {p.status !== "hidden" && (
                    <button className="btn btn-light btn-sm" onClick={() => setStatus(p.id, "hidden")}>{t.hide}</button>
                  )}
                  <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>{t.delete}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

/** A post's comments in the admin panel, each with a delete button. */
function CardComments({
  postId, remove, onRemoved,
}: { postId: string; remove: (id: string) => Promise<boolean>; onRemoved: () => void }) {
  const t = useT();
  const [list, setList] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`/api/admin/posts/${postId}/comments`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setList(d.comments))
      .catch(() => setFailed(true));
  }, [postId]);
  if (!list) return <small>{failed ? t.couldntLoadComments : t.loading}</small>;
  return (
    <ul className="card-comments">
      {list.map((c) => (
        <li key={c.id}>
          <span><b>{c.guestName}</b> {c.text}</span>
          <button
            aria-label={t.deleteComment}
            title={t.deleteComment}
            onClick={async () => {
              if (!confirm(t.confirmDeleteComment(c.guestName)) || !(await remove(c.id))) return;
              setList((l) => l && l.filter((x) => x.id !== c.id));
              onRemoved();
            }}
          >×</button>
        </li>
      ))}
    </ul>
  );
}
