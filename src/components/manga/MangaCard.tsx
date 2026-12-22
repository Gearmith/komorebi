"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/Feedback";
import type { LibraryManga } from "@/core/library/types";
import { mangaHref } from "@/lib/routes";
import { openManga } from "@/lib/view-motion";
import { Cover } from "./Cover";
import { ReaderLink } from "./ReaderLink";

interface MangaCardProps {
  manga: LibraryManga;
  /** Opens this chapter instead of the manga page. */
  chapterId?: string;
  /** Secondary line under the title, such as reading progress. */
  caption?: string;
  /** Small marker over the cover corner. */
  marker?: ReactNode;
}

const CARD_CLASSES = "pressable flex flex-col gap-2 rounded-card";

export function MangaCard({ manga, chapterId, caption, marker }: MangaCardProps) {
  const router = useRouter();
  const cover = useRef<HTMLDivElement>(null);
  const content = (
    <>
      <div className="relative">
        <Cover ref={cover} url={manga.coverUrl} referer={manga.imageReferer} className="shadow-soft" />
        {marker && <div className="absolute top-2 right-2">{marker}</div>}
      </div>
      <div className="px-0.5">
        <p className="line-clamp-2 text-sm leading-snug font-medium">{manga.title}</p>
        {caption && <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{caption}</p>}
      </div>
    </>
  );
  if (chapterId) {
    return (
      <ReaderLink manga={manga} chapterId={chapterId} className={CARD_CLASSES}>
        {content}
      </ReaderLink>
    );
  }
  const href = mangaHref(manga);
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        event.preventDefault();
        openManga(manga, cover.current, () => router.push(href));
      }}
      className={CARD_CLASSES}
    >
      {content}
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
    <div role="status" aria-label="Cargando" className={`${GRID_CLASSES} appear-late`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="aspect-[2/3]" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      ))}
    </div>
  );
}
