"use client";

import { useEffect } from "react";
import { LAUNCH_MARK_SIZE, markSvg } from "@/core/brand/launch-screens";

const MARK_URL = `data:image/svg+xml,${encodeURIComponent(markSvg(14))}`;

/** Fonts are on the device after the first visit; a slow network must not hold the app. */
const MAX_FONT_WAIT_MS = 600;

/**
 * Continues the system launch screen until the app can show the library. Only
 * the installed app displays it, and its styles in `globals.css` remove it
 * after a few seconds even if the app fails to start.
 */
export function Splash() {
  useEffect(() => {
    const start = () => {
      document.documentElement.dataset.started = "";
    };
    // Text drawn before its font arrives would change shape in view.
    const timer = setTimeout(start, MAX_FONT_WAIT_MS);
    void document.fonts.ready.then(start);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div aria-hidden className="splash">
      {/* eslint-disable-next-line @next/next/no-img-element -- inline drawing, nothing to optimize */}
      <img src={MARK_URL} alt="" width={LAUNCH_MARK_SIZE} height={LAUNCH_MARK_SIZE} />
    </div>
  );
}
