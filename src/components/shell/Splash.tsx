"use client";

import { useEffect, useRef } from "react";
import { LAUNCH_INSET_KEY, LAUNCH_MARK_SIZE, launchInset, markSvg } from "@/core/brand/launch-screens";

/** Drawn in the page itself: an image could arrive a frame after the background. */
const MARK = { __html: markSvg(14).replace("<svg ", `<svg width="${LAUNCH_MARK_SIZE}" height="${LAUNCH_MARK_SIZE}" `) };

/** iOS has settled the height of the page by then. */
const SETTLED_MS = 1000;

/** Keeps where the page starts, so the next launch places the mark without measuring. */
function rememberInset(splash: HTMLElement) {
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone;
  // On its side, the page says nothing about the portrait launch image.
  if (!installed || innerWidth !== screen.width) return;
  const inset = launchInset({
    screenHeight: screen.height,
    pageHeight: innerHeight,
    safeAreaTop: parseFloat(getComputedStyle(splash).paddingTop) || 0,
  });
  if (inset === null) return;
  try {
    localStorage.setItem(LAUNCH_INSET_KEY, String(inset));
  } catch {
    // Without storage, every launch works like the first one.
  }
}

/**
 * Continues the system launch screen until the app can show the library. Only
 * the installed app displays it, and its styles in `globals.css` remove it
 * after a few seconds even if the app fails to start.
 */
export function Splash() {
  const splash = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.documentElement.dataset.started = "";
    const timer = setTimeout(() => splash.current && rememberInset(splash.current), SETTLED_MS);
    return () => clearTimeout(timer);
  }, []);
  return <div ref={splash} aria-hidden className="splash" dangerouslySetInnerHTML={MARK} />;
}
