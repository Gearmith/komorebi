"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { BackLink } from "@/components/shell/BackLink";
import { ArrowLeft, ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import type { Chapter } from "@/core/engines/types";
import { findProgress, saveProgress, setChapterRead } from "@/core/library/library";
import type { LibraryManga, MangaRef } from "@/core/library/types";
import { getLibrary, updateLibrary } from "@/features/library/store";
import { imageProxyUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { mangaHref, readerHref } from "@/lib/routes";
import { leaveReader } from "@/lib/view-motion";

/** How far the reader must scroll down before the controls get out of the way. */
const HIDE_CONTROLS_AFTER_PX = 12;
/** Scrolling caused by the page slider must not hide the controls being used. */
const SLIDER_SCROLL_GRACE_MS = 800;
/** How long the previous chapter's scrolling gets to stop. */
const SETTLE_MS = 160;
/** Pages requested ahead of the one in view, so they are there when the reader arrives. */
const PAGES_AHEAD = 5;

interface ChapterReaderProps {
  /** What the library stores about the manga; `null` until it is known. */
  manga: LibraryManga | null;
  mangaRef: MangaRef;
  chapterId: string;
  chapterName: string;
  pages: string[];
  imageReferer: string;
  nextChapter: Chapter | null;
  previousChapter: Chapter | null;
}

/**
 * Long-strip reader. It reopens a chapter on the page where the reader left,
 * records the page in view as they scroll, and marks the chapter as read on
 * its last page.
 */
export function ChapterReader({
  manga,
  mangaRef,
  chapterId,
  chapterName,
  pages,
  imageReferer,
  nextChapter,
  previousChapter,
}: ChapterReaderProps) {
  const lastPage = pages.length - 1;
  const { sourceKey, mangaId } = mangaRef;
  const savedPage = useCallback(() => {
    const saved = findProgress(getLibrary(), { sourceKey, mangaId });
    return saved?.chapterId === chapterId ? Math.min(saved.page, lastPage) : 0;
  }, [sourceKey, mangaId, chapterId, lastPage]);
  const [initialPage] = useState(savedPage);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [controlsVisible, setControlsVisible] = useState(true);
  const main = useRef<HTMLElement>(null);
  const pageElements = useRef<(HTMLDivElement | null)[]>([]);
  const ignoreScrollUntil = useRef(0);

  const registerPage = useCallback((index: number, element: HTMLDivElement | null) => {
    pageElements.current[index] = element;
  }, []);

  // Start where the reader left off (or at the top of a new chapter), then
  // follow the page that crosses the middle of the screen. The router keeps a
  // chapter alive after leaving it, so the page is read again on every return.
  useLayoutEffect(() => {
    const strip = main.current;
    if (!strip) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.find((entry) => entry.isIntersecting);
        if (inView) setCurrentPage(Number((inView.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    const followPages = () => {
      for (const element of pageElements.current) if (element) observer.observe(element);
    };
    const startPage = savedPage();
    const release = startPage > 0 ? holdPage(strip, startPage) : holdTop(strip, followPages);
    if (startPage > 0) followPages();
    return () => {
      release();
      observer.disconnect();
    };

    /** Keeps a page in place while the ones above it load and change size, until the reader touches the screen. */
    function holdPage(strip: HTMLElement, index: number): () => void {
      const align = () => {
        ignoreScrollUntil.current = Date.now() + SLIDER_SCROLL_GRACE_MS;
        pageElements.current[index]?.scrollIntoView({ block: "start" });
      };
      align();
      // Runs before the screen is painted, so the page is never seen moving.
      const resize = new ResizeObserver(align);
      resize.observe(strip);
      const touched = new AbortController();
      const stop = () => {
        resize.disconnect();
        touched.abort();
      };
      for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) {
        window.addEventListener(type, stop, { passive: true, signal: touched.signal });
      }
      return stop;
    }

    /**
     * Opens a chapter at its top. The one before may still be moving: on iOS a
     * flick that has not ended takes the scroll back to where it was. Folding
     * the strip to one screen leaves it nowhere to go until it is still.
     */
    function holdTop(strip: HTMLElement, onStill: () => void): () => void {
      strip.style.height = "100dvh";
      strip.style.overflow = "hidden";
      window.scrollTo(0, 0);
      const unfold = () => {
        strip.style.removeProperty("height");
        strip.style.removeProperty("overflow");
      };
      const timer = setTimeout(() => {
        unfold();
        window.scrollTo(0, 0);
        // Only now: a page passing by meanwhile must not count as read.
        onStill();
      }, SETTLE_MS);
      return () => {
        clearTimeout(timer);
        unfold();
      };
    }
  }, [savedPage, pages.length]);

  // Remember the position on every page change, so nothing is lost if the tab closes.
  const title = manga?.title;
  const coverUrl = manga?.coverUrl;
  const mangaReferer = manga?.imageReferer;
  useEffect(() => {
    if (title === undefined || coverUrl === undefined || mangaReferer === undefined) return;
    const ref = { sourceKey, mangaId };
    updateLibrary((state) => {
      const next = saveProgress(
        state,
        { ...ref, title, coverUrl, imageReferer: mangaReferer, chapterId, chapterName, page: currentPage, pageCount: lastPage + 1 },
        Date.now(),
      );
      return currentPage === lastPage ? setChapterRead(next, ref, chapterId, true) : next;
    });
  }, [sourceKey, mangaId, title, coverUrl, mangaReferer, chapterId, chapterName, currentPage, lastPage]);

  // Controls step aside while reading down. Tab and Escape bring them back,
  // so keyboard readers are never locked out.
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > lastY + HIDE_CONTROLS_AFTER_PX && Date.now() > ignoreScrollUntil.current) setControlsVisible(false);
      lastY = y;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab" || event.key === "Escape") setControlsVisible(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const goToPage = (index: number) => {
    ignoreScrollUntil.current = Date.now() + SLIDER_SCROLL_GRACE_MS;
    pageElements.current[index]?.scrollIntoView({ block: "start" });
    setCurrentPage(index);
  };

  const pageLabel = `Página ${currentPage + 1} de ${pages.length}`;
  const barClasses = "fixed inset-x-0 z-20 bg-reader-bg/95 backdrop-blur transition-transform duration-350 ease-settle";

  return (
    <>
      <header inert={!controlsVisible} className={cn(barClasses, "top-0 border-b border-white/10 pt-safe", !controlsVisible && "-translate-y-full")}>
        <div className="mx-auto flex max-w-3xl items-center gap-1 px-2 py-1.5">
          <BackLink
            href={mangaHref(mangaRef)}
            leave={leaveReader}
            aria-label="Volver al manga"
            title="Volver al manga"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 hover:bg-white/10"
          >
            <ArrowLeft aria-hidden className="size-5" />
          </BackLink>
          <div className="min-w-0">
            <h1 className="truncate font-medium">{manga?.title ?? "Leyendo"}</h1>
            <p className="truncate text-sm text-reader-muted">{chapterName}</p>
          </div>
        </div>
      </header>

      <main ref={main} onClick={() => setControlsVisible((visible) => !visible)} className="mx-auto max-w-3xl pt-16 pb-8">
        {pages.map((url, index) => (
          <ReaderPage
            key={url}
            index={index}
            total={pages.length}
            url={url}
            referer={imageReferer}
            eager={index >= currentPage - 1 && index <= currentPage + PAGES_AHEAD}
            priority={index === initialPage}
            register={registerPage}
          />
        ))}

        <section
          aria-label="Fin del capítulo"
          onClick={(event) => event.stopPropagation()}
          className="flex flex-col items-center gap-4 px-4 pt-12 pb-28 text-center"
        >
          <p className="text-reader-muted">Fin de {chapterName}</p>
          {nextChapter ? (
            <Link href={readerHref(mangaRef, nextChapter.id)} replace className={buttonClasses("primary")}>
              Siguiente: {nextChapter.name}
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <p className="font-display text-xl">Estás al día</p>
          )}
          <BackLink href={mangaHref(mangaRef)} leave={leaveReader} className={buttonClasses("ghost")}>
            Volver al manga
          </BackLink>
        </section>
      </main>

      <footer inert={!controlsVisible} className={cn(barClasses, "bottom-0 border-t border-white/10 pb-safe", !controlsVisible && "translate-y-full")}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-2 py-1.5">
          <ChapterLink chapter={previousChapter} mangaRef={mangaRef} label="Capítulo anterior">
            <ChevronLeft aria-hidden className="size-5" />
          </ChapterLink>
          <input
            type="range"
            min={1}
            max={pages.length}
            value={currentPage + 1}
            aria-label="Página"
            aria-valuetext={pageLabel}
            onChange={(event) => goToPage(Number(event.target.value) - 1)}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-(--accent)"
          />
          <span aria-hidden className="w-16 shrink-0 text-center text-sm text-reader-muted tabular-nums">
            {currentPage + 1} / {pages.length}
          </span>
          <ChapterLink chapter={nextChapter} mangaRef={mangaRef} label="Capítulo siguiente">
            <ChevronRight aria-hidden className="size-5" />
          </ChapterLink>
        </div>
      </footer>

      {/* Always-visible progress line, so position is clear with the controls hidden. */}
      <div
        role="progressbar"
        aria-label="Progreso del capítulo"
        aria-valuemin={1}
        aria-valuemax={pages.length}
        aria-valuenow={currentPage + 1}
        aria-valuetext={pageLabel}
        className="fixed inset-x-0 bottom-0 z-10 h-0.5 bg-white/10"
      >
        <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${((currentPage + 1) / pages.length) * 100}%` }} />
      </div>
    </>
  );
}

interface ChapterLinkProps {
  chapter: Chapter | null;
  mangaRef: MangaRef;
  label: string;
  children: React.ReactNode;
}

function ChapterLink({ chapter, mangaRef, label, children }: ChapterLinkProps) {
  const classes = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200";
  if (!chapter) {
    return (
      <span role="link" aria-disabled aria-label={label} className={cn(classes, "opacity-35")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={readerHref(mangaRef, chapter.id)} replace aria-label={`${label}: ${chapter.name}`} title={`${label}: ${chapter.name}`} className={cn(classes, "hover:bg-white/10")}>
      {children}
    </Link>
  );
}

interface ReaderPageProps {
  index: number;
  total: number;
  url: string;
  referer: string;
  eager: boolean;
  /** The page the reader is waiting for; it downloads before the others. */
  priority: boolean;
  register: (index: number, element: HTMLDivElement | null) => void;
}

/** One page of the strip. A page that fails to load can be retried on its own. */
const ReaderPage = memo(function ReaderPage({ index, total, url, referer, eager, priority, register }: ReaderPageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  const retry = (event: MouseEvent) => {
    event.stopPropagation();
    setStatus("loading");
    setAttempt(attempt + 1);
  };

  return (
    <div ref={(element) => register(index, element)} data-index={index}>
      {status === "error" ? (
        <div className="flex aspect-[2/3] flex-col items-center justify-center gap-3 border-y border-white/10 text-reader-muted">
          <ImageOff aria-hidden className="size-8" />
          <p>
            No se pudo cargar la página {index + 1}
          </p>
          <Button onClick={retry}>Reintentar</Button>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- pages stream through our own proxy at full size; next/image would recompress them and spend Vercel's image quota
        <img
          key={attempt}
          src={`${imageProxyUrl(url, referer)}${attempt > 0 ? `&retry=${attempt}` : ""}`}
          alt={`Página ${index + 1} de ${total}`}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
          // Until it loads, the page keeps a typical manga proportion so the strip does not jump.
          className={cn("mx-auto block w-full", status === "loading" && "aspect-[2/3] bg-white/5")}
        />
      )}
    </div>
  );
});
