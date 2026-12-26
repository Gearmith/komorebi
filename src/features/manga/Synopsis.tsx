"use client";

import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/cn";

const RESIZE_MS = 250;

/** Two lines of the description. "Ver más" opens the rest and the details in `children`. */
export function Synopsis({ description, children }: { description: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  // While it closes, the whole text stays until the box has shrunk over it.
  const [full, setFull] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const resize = useRef<Animation | null>(null);

  const toggle = () => {
    const next = !expanded;
    const element = box.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setExpanded(next);
      setFull(next);
      return;
    }
    // Measured before the running animation stops, so a second tap continues from there.
    const from = element.offsetHeight;
    resize.current?.cancel();
    flushSync(() => {
      setExpanded(next);
      setFull(next);
    });
    const to = element.offsetHeight;
    if (!next) flushSync(() => setFull(true));
    element.style.overflow = "hidden";
    const easing = getComputedStyle(element).getPropertyValue("--ease-settle").trim() || "ease-out";
    const animation = element.animate({ height: [`${from}px`, `${to}px`] }, { duration: RESIZE_MS, easing });
    animation.onfinish = () => {
      element.style.overflow = "";
      // Before the next frame: at its natural height the whole text would flash.
      if (!next) flushSync(() => setFull(false));
    };
    resize.current = animation;
  };

  return (
    <div className="mx-5 mt-4 text-[0.9375rem] leading-5">
      <div ref={box}>
        {description && <p className={cn("whitespace-pre-line opacity-90", !full && "line-clamp-2")}>{description}</p>}
        {full && <div inert={!expanded}>{children}</div>}
      </div>
      <button type="button" aria-expanded={expanded} onClick={toggle} className="min-h-11 cursor-pointer font-semibold text-amber">
        {expanded ? "Ver menos" : "Ver más"}
      </button>
    </div>
  );
}
