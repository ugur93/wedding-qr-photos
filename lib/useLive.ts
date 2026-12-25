"use client";
import { useEffect, useRef } from "react";

/** Tells the slideshow how many likes have just come in. Does nothing without Convex. */
export function useLiveHearts(convexUrl: string, onHearts: (n: number) => void) {
  const cb = useRef(onHearts);
  cb.current = onHearts;
  useEffect(() => {
    if (!convexUrl) return;
    let stop = () => {};
    let cancelled = false;
    (async () => {
      const [{ ConvexClient }, { api }] = await Promise.all([import("convex/browser"), import("@/convex/_generated/api")]);
      if (cancelled) return;
      const client = new ConvexClient(convexUrl);
      let seen: number | null = null;
      client.onUpdate(api.live.hearts, {}, (count) => {
        if (seen !== null && count > seen) cb.current(count - seen);
        seen = count;
      }, () => {});
      stop = () => void client.close();
    })().catch(() => {});
    return () => { cancelled = true; stop(); };
  }, [convexUrl]);
}

/** Calls `onChange` within a second or two when anything in the gallery changes. Does nothing without Convex. */
export function useLive(convexUrl: string, onChange: () => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    if (!convexUrl) return;
    let stop = () => {};
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const [{ ConvexClient }, { api }] = await Promise.all([import("convex/browser"), import("@/convex/_generated/api")]);
      if (cancelled) return;
      const client = new ConvexClient(convexUrl);
      let seen: number | null = null;
      client.onUpdate(api.live.revision, {}, (rev) => {
        const first = seen === null;
        seen = rev;
        if (first) return;
        // Spread the reloads out a little, so 150 phones don't all ask at the same moment.
        clearTimeout(timer);
        timer = setTimeout(() => cb.current(), Math.random() * 1200);
      }, () => { /* the regular refresh still runs */ });
      stop = () => void client.close();
    })().catch(() => { /* the regular refresh still runs */ });
    return () => { cancelled = true; clearTimeout(timer); stop(); };
  }, [convexUrl]);
}
