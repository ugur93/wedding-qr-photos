"use client";
import { useEffect, useRef } from "react";

/** The phone's back button closes a sheet instead of leaving the site. `canClose` may ask first. Returns the close function. */
export function useBackToClose(canClose: () => boolean, onClose: () => void) {
  const ref = useRef({ canClose, onClose });
  ref.current = { canClose, onClose };
  useEffect(() => {
    if (!history.state?.sheet) history.pushState({ sheet: true }, "");
    const onPop = () => {
      if (ref.current.canClose()) ref.current.onClose();
      else history.pushState({ sheet: true }, "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return () => history.back();
}
