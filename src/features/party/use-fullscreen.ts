"use client";

import { type RefObject, useEffect, useState } from "react";

/** Full screen for a whole part of the page, so the chat comes along. Not every phone allows it. */
export function useFullscreen(box: RefObject<HTMLElement | null>) {
  const [state, setState] = useState({ supported: false, full: false });

  useEffect(() => {
    const read = () => setState({ supported: document.fullscreenEnabled, full: document.fullscreenElement === box.current });
    read();
    document.addEventListener("fullscreenchange", read);
    return () => document.removeEventListener("fullscreenchange", read);
  }, [box]);

  const toggle = () => {
    // A refusal leaves the page as it is, which needs no message.
    void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())?.catch(() => {});
  };
  return { ...state, toggle };
}
