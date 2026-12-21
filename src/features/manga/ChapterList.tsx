"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import type { Chapter } from "@/core/engines/types";
import { setChapterRead } from "@/core/library/library";
import type { MangaRef } from "@/core/library/types";
import { updateLibrary } from "@/features/library/store";
import { cn } from "@/lib/cn";
import { readerHref } from "@/lib/routes";

/** Long series pass a thousand chapters; rows are added as the reader scrolls down. */
const ROWS_PER_STEP = 60;
/** How far below the screen the next rows are added, so the end is never seen. */
const ADD_ROWS_AHEAD = "1500px";

interface ChapterListProps {
  chapters: Chapter[];
  sourceKey: string;
  mangaId: string;
  readChapters: readonly string[];
  /** Chapter in progress and the page reached. */
  resume: { chapterId: string; label: string } | null;
}

export function ChapterList({ chapters, sourceKey, mangaId, readChapters, resume }: ChapterListProps) {
  const [rows, setRows] = useState(ROWS_PER_STEP);
  const end = useRef<HTMLDivElement>(null);
  const read = new Set(readChapters);
  const hasMore = rows < chapters.length;

  useEffect(() => {
    if (!hasMore || !end.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setRows((count) => count + ROWS_PER_STEP);
      },
      { rootMargin: ADD_ROWS_AHEAD },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
    // `rows` restarts the observer: it only reports changes, and the end may still be near.
  }, [hasMore, rows]);

  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {chapters.slice(0, rows).map((chapter) => (
          <ChapterRow
            key={chapter.id}
            chapter={chapter}
            sourceKey={sourceKey}
            mangaId={mangaId}
            read={read.has(chapter.id)}
            resumeLabel={resume?.chapterId === chapter.id ? resume.label : null}
          />
        ))}
      </ul>
      {hasMore && <div ref={end} aria-hidden />}
    </>
  );
}

interface ChapterRowProps extends MangaRef {
  chapter: Chapter;
  read: boolean;
  resumeLabel: string | null;
}

const ChapterRow = memo(function ChapterRow({ chapter, sourceKey, mangaId, read, resumeLabel }: ChapterRowProps) {
  const ref = { sourceKey, mangaId };
  const details = [chapter.date, chapter.scanlator].filter(Boolean).join(" · ");
  return (
    <li className="flex items-stretch">
      <Link
        href={readerHref(ref, chapter.id)}
        className="flex min-h-14 min-w-0 flex-1 flex-col justify-center px-4 py-2 transition-colors duration-200 hover:bg-surface-muted"
      >
        <span className={cn("truncate font-medium", read && "text-ink-muted")}>{chapter.name}</span>
        <span className="flex flex-wrap gap-x-2 text-sm text-ink-muted">
          {resumeLabel && <span className="font-medium text-accent-strong">{resumeLabel}</span>}
          {details && <span className="truncate">{details}</span>}
        </span>
      </Link>
      <button
        type="button"
        aria-pressed={read}
        aria-label={`Mark ${chapter.name} as read`}
        title={read ? "Mark as unread" : "Mark as read"}
        onClick={() => updateLibrary((state) => setChapterRead(state, ref, chapter.id, !read))}
        className="flex w-14 shrink-0 cursor-pointer items-center justify-center transition-colors duration-200 hover:bg-surface-muted"
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full border transition-colors duration-200",
            read ? "border-positive bg-positive-soft text-positive" : "border-control-line text-transparent",
          )}
        >
          <Check aria-hidden className="size-3.5" />
        </span>
      </button>
    </li>
  );
});
