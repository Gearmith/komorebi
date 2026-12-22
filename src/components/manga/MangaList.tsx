import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/Feedback";
import type { LibraryManga } from "@/core/library/types";
import { cn } from "@/lib/cn";
import { Cover } from "./Cover";
import { MangaLink } from "./MangaLink";

/** Heading of a group of manga, with an optional way to see more. */
export function SectionHeading({ id, children, action }: { id: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-section font-bold tracking-[-0.02em]">
        {children}
      </h2>
      {action}
    </div>
  );
}

/** Covers side by side, scrolled with the finger to the edges of the screen. */
export function Shelf({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="no-scrollbar -mx-5 mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-5">
      {children}
    </ul>
  );
}

interface MangaCardProps {
  manga: LibraryManga;
  /** Small label over the cover. */
  tag?: string;
  /** What goes under the cover. The title when missing. */
  children?: ReactNode;
}

/** A cover that opens its manga. Its width is that of its container. */
export function MangaCard({ manga, tag, children }: MangaCardProps) {
  return (
    <MangaLink manga={manga} className="block" aria-label={tag ? `${manga.title}, ${tag}` : undefined}>
      <div className="relative">
        <Cover url={manga.coverUrl} referer={manga.imageReferer} alt={children ? manga.title : ""} />
        {tag && <span className="glass-dark absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full px-2.5 py-0.75 text-[0.8125rem] leading-5 font-semibold">{tag}</span>}
      </div>
      {children ?? <p className="mt-2 line-clamp-2 font-display text-base leading-5 font-semibold">{manga.title}</p>}
    </MangaLink>
  );
}

interface MangaRowProps {
  manga: LibraryManga;
  /** Cover width, as a class. */
  coverClassName?: string;
  children?: ReactNode;
  /** An action at the end of the row. */
  action?: ReactNode;
}

export function MangaRow({ manga, coverClassName = "w-14 [--cover-radius:0.375rem]", children, action }: MangaRowProps) {
  return (
    <li className="flex items-center gap-3.5 border-t border-line">
      <MangaLink manga={manga} className="flex min-w-0 flex-1 items-center gap-3.5 py-2.5">
        <Cover url={manga.coverUrl} referer={manga.imageReferer} className={coverClassName} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-display text-[1.0625rem] leading-5.5 font-semibold">{manga.title}</p>
          {children}
        </div>
      </MangaLink>
      {action}
    </li>
  );
}

const GRID_CLASSES = "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4";

export function MangaGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className={GRID_CLASSES}>
      {children}
    </ul>
  );
}

export function MangaGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role="status" aria-label="Cargando" className={cn(GRID_CLASSES, "appear-late")}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="aspect-[2/3] rounded-[0.625rem]" />
      ))}
    </div>
  );
}

export function ShelfSkeleton() {
  return (
    <div role="status" aria-label="Cargando" className="appear-late -mr-5 mt-3 flex gap-3 overflow-hidden pb-5">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="aspect-[2/3] w-33 shrink-0 rounded-[0.625rem]" />
      ))}
    </div>
  );
}
