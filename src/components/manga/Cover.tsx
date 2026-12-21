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
  priority?: boolean;
}

/** Manga cover in a fixed 2:3 frame, so the grid never shifts while images load. */
export function Cover({ url, referer, alt = "", className, priority = false }: CoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = url && failedUrl !== url;
  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden rounded-card bg-surface-muted", className)}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- covers come through our own proxy; next/image would spend Vercel's image quota
        <img
          src={coverUrl(url, referer)}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onError={() => setFailedUrl(url)}
          className="size-full object-cover"
        />
      ) : (
        <div className="flex size-full items-center justify-center text-ink-muted/60">
          <ImageOff aria-hidden className="size-7" />
        </div>
      )}
    </div>
  );
}
