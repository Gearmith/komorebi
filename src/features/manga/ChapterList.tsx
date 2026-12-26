"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, Smartphone } from "lucide-react";
import { ChapterTitle } from "@/components/manga/ChapterTitle";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { Presence } from "@/components/ui/Presence";
import { formatChapterDate } from "@/core/chapters/name";
import type { Chapter } from "@/core/engines/types";
import { setChapterRead, setChaptersRead, unreadBefore } from "@/core/library/library";
import type { MangaRef } from "@/core/library/types";
import { getLibrary, updateLibrary, useLibrary } from "@/features/library/store";
import { cn } from "@/lib/cn";

/** Long series pass a thousand chapters; rows are added as the reader scrolls down. */
const ROWS_PER_STEP = 60;
/** How far below the screen the next rows are added, so the end is never seen. */
const ADD_ROWS_AHEAD = "1500px";
/** Long enough to read the notice and reach it. */
const NOTICE_MS = 8000;

/** Something to do about the chapters before the one just marked. */
interface EarlierNotice {
  kind: "offer" | "done";
  chapterIds: string[];
}

interface ChapterListProps {
  /** Newest first. */
  chapters: Chapter[];
  sourceKey: string;
  mangaId: string;
  readChapters: readonly string[];
  /** Chapters kept on the device. */
  savedChapters: readonly string[];
  /** Chapter in progress and the page reached. */
  resume: { chapterId: string; page: number; pageCount: number } | null;
  hideUnreadTitles: boolean;
}

/** Panel with the chapters of a manga. */
export function ChapterList({ chapters, sourceKey, mangaId, readChapters, savedChapters, resume, hideUnreadTitles }: ChapterListProps) {
  const [rows, setRows] = useState(ROWS_PER_STEP);
  const [oldestFirst, setOldestFirst] = useState(false);
  const [titlesHidden, setTitlesHidden] = useState(hideUnreadTitles);
  const [now] = useState(() => Date.now());
  const list = useRef<HTMLUListElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const read = new Set(readChapters);
  const ordered = oldestFirst ? chapters.toReversed() : chapters;
  const resumeRow = ordered.findIndex((chapter) => chapter.id === resume?.chapterId);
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

  const library = useLibrary();
  const earlier = resume ? unreadBefore(library, { sourceKey, mangaId }, chapters, resume.chapterId) : [];
  // The notice keeps its text while it leaves.
  const [notice, setNotice] = useState<EarlierNotice | null>(null);
  const [noticeShown, setNoticeShown] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNoticeShown(false), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const markEarlier = (chapterIds: string[]) => {
    updateLibrary((state) => setChaptersRead(state, { sourceKey, mangaId }, chapterIds, true));
    setNotice({ kind: "done", chapterIds });
    setNoticeShown(true);
  };
  const undo = (chapterIds: string[]) => {
    updateLibrary((state) => setChaptersRead(state, { sourceKey, mangaId }, chapterIds, false));
    setNoticeShown(false);
  };
  const toggleRead = useCallback(
    (chapterId: string, read: boolean) => {
      const ref = { sourceKey, mangaId };
      updateLibrary((state) => setChapterRead(state, ref, chapterId, read));
      const chapterIds = read ? unreadBefore(getLibrary(), ref, chapters, chapterId) : [];
      if (chapterIds.length > 0) setNotice({ kind: "offer", chapterIds });
      setNoticeShown(chapterIds.length > 0);
    },
    [chapters, sourceKey, mangaId],
  );

  const goToLast = () => {
    // The row may not be on the page yet.
    flushSync(() => setRows((count) => Math.max(count, resumeRow + ROWS_PER_STEP)));
    list.current?.children[resumeRow]?.scrollIntoView({ block: "center" });
  };

  const pill = "pressable min-h-11 cursor-pointer rounded-full bg-white/16 px-4 text-[0.9375rem] font-semibold";
  return (
    <>
      <section aria-labelledby="chapters-heading" className="panel-dark mx-3 mt-4.5 rounded-[1.875rem] px-4 pt-2.5 pb-1.5">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 id="chapters-heading" className="text-section font-bold tracking-[-0.02em]">
            Capítulos
          </h2>
          {hideUnreadTitles && (
            <button type="button" onClick={() => setTitlesHidden(!titlesHidden)} className="min-h-11 cursor-pointer text-[0.9375rem] font-semibold text-amber">
              {titlesHidden ? "Mostrar títulos" : "Ocultar títulos"}
            </button>
          )}
        </div>
        {chapters.length > 1 && (
          <div className="mt-0.5 mb-3 flex flex-wrap gap-2">
            {resumeRow >= 0 && (
              <button type="button" onClick={goToLast} className={pill}>
                Ir al último
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOldestFirst(!oldestFirst);
                setRows(ROWS_PER_STEP);
              }}
              className={pill}
            >
              {oldestFirst ? "Más antiguos primero" : "Más nuevos primero"}
            </button>
            {earlier.length > 0 && (
              <button type="button" onClick={() => markEarlier(earlier)} className={pill}>
                {earlier.length === 1 ? "Marcar el anterior como leído" : `Marcar ${earlier.length} anteriores como leídos`}
              </button>
            )}
          </div>
        )}
        <ul ref={list}>
          {ordered.slice(0, rows).map((chapter) => {
            const isRead = read.has(chapter.id);
            const current = resume?.chapterId === chapter.id ? resume : null;
            return (
              <ChapterRow
                key={chapter.id}
                chapter={chapter}
                sourceKey={sourceKey}
                mangaId={mangaId}
                read={isRead}
                saved={savedChapters.includes(chapter.id)}
                titleHidden={titlesHidden && !isRead && !current}
                page={current ? current.page + 1 : null}
                pageCount={current?.pageCount ?? 0}
                now={now}
                onToggleRead={toggleRead}
              />
            );
          })}
        </ul>
        {hasMore && <div ref={end} aria-hidden />}
      </section>
      {/* Outside the panel, whose blur would hold it in place. */}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--bottom)+0.5rem)] z-20 mx-auto max-w-md">
        {notice && (
          <Presence key={notice.kind} show={noticeShown} className="bg-surface-muted shadow-[0_10px_30px_rgb(0_0_0/0.4)] pointer-events-auto flex min-h-14 items-center justify-between gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-[0.9375rem] leading-5">
            <span className="tabular-nums">{describeNotice(notice)}</span>
            <button
              type="button"
              onClick={() => (notice.kind === "offer" ? markEarlier : undo)(notice.chapterIds)}
              className="pressable min-h-11 shrink-0 cursor-pointer rounded-full bg-white/16 px-4 font-semibold"
            >
              {notice.kind === "offer" ? "Marcar leídos" : "Deshacer"}
            </button>
          </Presence>
        )}
      </div>
    </>
  );
}

function describeNotice({ kind, chapterIds: { length } }: EarlierNotice): string {
  if (kind === "offer") return length === 1 ? "Hay 1 anterior sin leer" : `Hay ${length} anteriores sin leer`;
  return length === 1 ? "1 marcado como leído" : `${length} marcados como leídos`;
}

interface ChapterRowProps extends MangaRef {
  chapter: Chapter;
  read: boolean;
  saved: boolean;
  titleHidden: boolean;
  /** Page reached in the chapter in progress; `null` in the others. */
  page: number | null;
  pageCount: number;
  now: number;
  onToggleRead: (chapterId: string, read: boolean) => void;
}

const ChapterRow = memo(function ChapterRow({ chapter, sourceKey, mangaId, read, saved, titleHidden, page, pageCount, now, onToggleRead }: ChapterRowProps) {
  const ref = { sourceKey, mangaId };
  const inProgress = page !== null && !read;
  const details = [inProgress ? `Página ${page} de ${pageCount}` : read && "Leído", formatChapterDate(chapter.date, now), chapter.scanlator]
    .filter(Boolean)
    .join(", ");
  return (
    <li className="flex items-stretch border-t border-white/15">
      <ReaderLink manga={ref} chapterId={chapter.id} className="flex min-h-16 min-w-0 flex-1 flex-col justify-center py-2.25">
        <span className={cn("line-clamp-2 text-base leading-5.25", read ? "opacity-80" : "font-semibold")}>
          <ChapterTitle name={chapter.name} hidden={titleHidden} />
        </span>
        <span className="mt-px flex items-center gap-1.5 text-[0.8125rem] leading-4.5 text-ink-muted">
          <span className="truncate">{details}</span>
          {saved && <Smartphone aria-label="Guardado en el teléfono" className="size-3.5 shrink-0" />}
        </span>
      </ReaderLink>
      <button
        type="button"
        aria-pressed={read}
        aria-label={`Marcar ${chapter.name} como leído`}
        onClick={() => onToggleRead(chapter.id, !read)}
        className="-mr-2 flex w-11 shrink-0 cursor-pointer items-center justify-center"
      >
        {inProgress ? <PageRing value={page / Math.max(pageCount, 1)} /> : <Check aria-hidden className={cn("size-5", read ? "text-white" : "text-white/35")} strokeWidth={2.4} />}
      </button>
    </li>
  );
});

function PageRing({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth={3} aria-hidden className="size-6">
      <circle cx="12" cy="12" r="9.5" className="stroke-white/25" />
      <circle cx="12" cy="12" r="9.5" pathLength={100} strokeDasharray={`${value * 100} 100`} strokeLinecap="round" transform="rotate(-90 12 12)" className="stroke-accent" />
    </svg>
  );
}
