"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { coverCrop } from "@/core/glass/crop";
import { cn } from "@/lib/cn";
import { createGlassPane } from "@/lib/liquid-glass";

/** Part of the image kept in view: a little above the middle, where faces are. */
const FOCUS = { x: 0.5, y: 0.22 };
/** The image is taller than its frame by this much on each side, to slide behind the glass. */
const SLACK = 0.06;
const RESTING_LIGHT = -Math.PI * 0.7;
/** Share of the way to the target covered per frame. */
const PRESS_SPEED = 0.18;

interface GlassOverImageProps {
  src: string;
  className?: string;
  /** Placement and padding of the pane. */
  paneClassName?: string;
  children: ReactNode;
}

/**
 * An image with a pane of liquid glass on it. The image slides slowly as the
 * page scrolls and the glass bends it as it passes. It draws only when
 * something changes. Without WebGL the pane is a dark blur.
 */
export function GlassOverImage({ src, className, paneClassName, children }: GlassOverImageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  /** The glass has finished fading in over the plain pane, which can go. */
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const [frameElement, image, paneElement, canvasElement] = [frame.current, picture.current, pane.current, canvas.current];
    if (!frameElement || !image || !paneElement || !canvasElement) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop = new AbortController();
    const { signal } = stop;
    let glass: ReturnType<typeof createGlassPane> = null;
    let request = 0;
    let press = 0;
    let pressTarget = 0;
    let touch = { x: 0, y: 0 };

    const draw = () => {
      request = 0;
      const box = frameElement.getBoundingClientRect();
      if (!glass || box.width === 0 || box.bottom < 0 || box.top > window.innerHeight) return;
      press += (pressTarget - press) * PRESS_SPEED;
      if (Math.abs(pressTarget - press) < 0.005) press = pressTarget;

      // -1 with the frame at the top of the screen, 1 at the bottom.
      const place = still ? 0 : Math.max(-1, Math.min(1, (box.top + box.height / 2) / (window.innerHeight / 2) - 1));
      const width = frameElement.clientWidth;
      const height = frameElement.clientHeight;
      const slide = -place * SLACK * height;
      image.style.transform = `translateY(${slide}px)`;
      const crop = coverCrop(
        { x: 0, y: -SLACK * height + slide, width, height: height * (1 + 2 * SLACK) },
        { width: image.naturalWidth, height: image.naturalHeight },
        FOCUS,
      );
      glass.draw({
        width: paneElement.clientWidth,
        height: paneElement.clientHeight,
        radius: Number.parseFloat(getComputedStyle(paneElement).borderTopLeftRadius) || 0,
        image: { ...crop, x: crop.x - paneElement.offsetLeft, y: crop.y - paneElement.offsetTop },
        light: RESTING_LIGHT + place * 0.6,
        touch,
        press,
      });
      if (press !== pressTarget) schedule();
    };
    const schedule = () => {
      if (!request) request = requestAnimationFrame(draw);
    };

    const start = () => {
      if (signal.aborted || image.naturalWidth === 0) return;
      glass = createGlassPane(canvasElement, image);
      if (!glass) return;
      draw();
      setDrawn(true);
    };
    image.decode().then(start, () => undefined);

    const release = () => {
      pressTarget = 0;
      schedule();
    };
    const onPointer = (event: PointerEvent) => {
      const box = paneElement.getBoundingClientRect();
      touch = { x: event.clientX - box.left, y: event.clientY - box.top };
      if (event.type === "pointerdown") pressTarget = still ? 0 : 1;
      if (pressTarget > 0) schedule();
    };
    frameElement.addEventListener("pointerdown", onPointer, { signal });
    frameElement.addEventListener("pointermove", onPointer, { signal });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) frameElement.addEventListener(type, release, { signal });
    window.addEventListener("scroll", schedule, { passive: true, signal });
    canvasElement.addEventListener(
      "webglcontextlost",
      (event) => {
        // Lets the browser give it back, for example after the app was in the background.
        event.preventDefault();
        glass = null;
        setDrawn(false);
        setCovered(false);
      },
      { signal },
    );
    canvasElement.addEventListener("webglcontextrestored", start, { signal });
    const resize = new ResizeObserver(schedule);
    resize.observe(paneElement);

    return () => {
      stop.abort();
      resize.disconnect();
      cancelAnimationFrame(request);
      glass?.dispose();
    };
  }, [src]);

  return (
    <div ref={frame} className={cn("relative overflow-hidden", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- also the texture of the glass, which needs it from this origin */}
      <img
        ref={picture}
        src={src}
        alt=""
        fetchPriority="high"
        className="absolute inset-x-0 max-w-none object-cover"
        style={{ top: `${-SLACK * 100}%`, width: "100%", height: `${(1 + 2 * SLACK) * 100}%`, objectPosition: `${FOCUS.x * 100}% ${FOCUS.y * 100}%` }}
      />
      <div ref={pane} className={cn("absolute", !covered && "bg-reader-bg/70 backdrop-blur-xl", paneClassName)}>
        <canvas
          ref={canvas}
          aria-hidden
          onTransitionEnd={() => setCovered(drawn)}
          className={cn("absolute inset-0 size-full", drawn ? "opacity-100 transition-opacity duration-350 ease-settle" : "invisible opacity-0")}
        />
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}
