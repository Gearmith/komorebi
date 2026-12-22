"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { coverUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

interface CoverProps {
  url: string;
  referer: string;
  /** Empty when the title is shown next to the cover. */
  alt?: string;
  className?: string;
  /** Loads first and shows at once, without fading in. */
  priority?: boolean;
  /** Marks the cover of the manga page, where `lib/view-motion` takes it. */
  "data-manga-cover"?: string;
}

function markLoaded(image: HTMLImageElement | null) {
  if (image?.complete && image.naturalWidth > 0) image.setAttribute("data-loaded", "");
}

/** Manga cover in a fixed 2:3 frame, so the page never shifts while images load. */
export function Cover({ url, referer, alt = "", className, priority = false, ...props }: CoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = url && failedUrl !== url;
  return (
    <div {...props} data-cover="" className={cn("relative aspect-[2/3] shrink-0 overflow-hidden rounded-[var(--cover-radius,0.625rem)] bg-surface-muted shadow-cover", className)}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- covers come through our own proxy; next/image would spend Vercel's image quota
        <img
          // An image already in memory is marked before it paints, so it does not fade in again.
          ref={markLoaded}
          src={coverUrl(url, referer)}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding={priority ? "sync" : "async"}
          onLoad={(event) => markLoaded(event.currentTarget)}
          onError={() => setFailedUrl(url)}
          className={cn("size-full object-cover", !priority && "fade-in-loaded")}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-ink-muted">
          <ImageOff aria-hidden className="size-1/4 max-w-7" />
        </div>
      )}
    </div>
  );
}

/** The cover, blurred, as the light of what sits on top of it. Decorative. */
export function CoverGlow({ url, referer }: { url: string; referer: string }) {
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the same proxied file as the cover
    <img
      ref={markLoaded}
      src={coverUrl(url, referer)}
      alt=""
      onLoad={(event) => markLoaded(event.currentTarget)}
      // Larger than its frame, so the blurred border stays outside.
      className="fade-in-loaded pointer-events-none absolute -inset-15 h-[calc(100%+7.5rem)] w-[calc(100%+7.5rem)] max-w-none object-cover blur-[34px] saturate-130 will-change-transform"
    />
  );
}
