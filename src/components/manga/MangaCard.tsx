import type { ReactNode } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/Feedback";
import { cn } from "@/lib/cn";
import { Cover } from "./Cover";

interface MangaCardProps {
  href: string;
  title: string;
  coverUrl: string;
  imageReferer: string;
  /** Secondary line under the title, such as reading progress. */
  caption?: string;
  /** Small marker over the cover corner. */
  marker?: ReactNode;
  className?: string;
}

export function MangaCard({ href, title, coverUrl, imageReferer, caption, marker, className }: MangaCardProps) {
  return (
    <Link href={href} className={cn("group flex flex-col gap-2 rounded-card", className)}>
      <div className="relative">
        <Cover
          url={coverUrl}
          referer={imageReferer}
          className="shadow-soft transition-transform duration-200 group-hover:-translate-y-0.5"
        />
        {marker && <div className="absolute top-2 right-2">{marker}</div>}
      </div>
      <div className="px-0.5">
        <p className="line-clamp-2 text-sm leading-snug font-medium">{title}</p>
        {caption && <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{caption}</p>}
      </div>
    </Link>
  );
}

const GRID_CLASSES = "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-5 xl:grid-cols-6";

export function MangaGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className={GRID_CLASSES}>
      {children}
    </ul>
  );
}

export function MangaGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className={GRID_CLASSES}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="aspect-[2/3]" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      ))}
    </div>
  );
}
