"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Presence } from "@/components/ui/Presence";
import type { Chapter } from "@/core/engines/types";
import { findProgress, isChapterRead, saveProgress, setChapterRead } from "@/core/library/library";
import type { LibraryManga, MangaRef } from "@/core/library/types";
import { getLibrary, updateLibrary, useLibrary } from "@/features/library/store";
import { imageProxyUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { readerHref } from "@/core/navigation/routes";
import { ChapterEnd } from "./ChapterEnd";
import { ReaderControls } from "./ReaderControls";

/** How far the reader must scroll down before the controls get out of the way. */
const HIDE_CONTROLS_AFTER_PX = 6;
/** Scrolling caused by the page slider must not hide the controls being used. */
const SLIDER_SCROLL_GRACE_MS = 800;
/** How long the previous chapter's scrolling gets to stop. */
const SETTLE_MS = 160;
/** How long the notice of a chapter already read stays. */
const ALREADY_READ_MS = 7000;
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
  /** First chapter after this one that waits to be read. */
  nextUnread: Chapter | null;
  /** Place of the chapter in the series, from 1; `null` while the list is not known. */
  position: number | null;
  total: number;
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
  nextUnread,
  position,
  total,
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
  // Opened from the list by mistake, perhaps. Going back to the chapter in progress is not that.
  const [alreadyRead, setAlreadyRead] = useState(
    () => isChapterRead(getLibrary(), mangaRef, chapterId) && findProgress(getLibrary(), mangaRef)?.chapterId !== chapterId,
  );
  const library = useLibrary();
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

  useEffect(() => {
    if (!alreadyRead) return;
    const timer = setTimeout(() => setAlreadyRead(false), ALREADY_READ_MS);
    return () => clearTimeout(timer);
  }, [alreadyRead]);

  const goToPage = (index: number) => {
    ignoreScrollUntil.current = Date.now() + SLIDER_SCROLL_GRACE_MS;
    pageElements.current[index]?.scrollIntoView({ block: "start" });
    setCurrentPage(index);
  };

  const nextTitleHidden = library.settings.hideUnreadTitles && nextChapter !== null && !isChapterRead(library, mangaRef, nextChapter.id);
  return (
    <>
      <ReaderControls
        visible={controlsVisible}
        mangaRef={mangaRef}
        mangaTitle={manga?.title ?? "Leyendo"}
        chapterName={chapterName}
        page={currentPage}
        pageCount={pages.length}
        onPage={goToPage}
        previous={previousChapter}
        next={nextChapter}
      />

      {nextUnread && (
        <Presence show={alreadyRead && controlsVisible} role="status" className="glass-strong fixed inset-x-4 top-[calc(var(--top)+3.75rem)] z-20 mx-auto flex max-w-md items-center gap-2 rounded-[1.375rem] py-1 pr-1 pl-4 text-[0.9375rem]">
          <p className="min-w-0 flex-1 leading-5">Ya leíste este capítulo</p>
          <Link href={readerHref(mangaRef, nextUnread.id)} replace className={buttonClasses("ghost")}>
            Ir al {nextUnread.number ?? "siguiente"}
          </Link>
        </Presence>
      )}

      <main ref={main} onClick={() => setControlsVisible((visible) => !visible)} className="mx-auto max-w-3xl pt-[env(safe-area-inset-top)]">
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

        {/* It can fill the screen, so being here counts as being on the last page. */}
        <div ref={(element) => registerPage(pages.length, element)} data-index={lastPage}>
          <ChapterEnd
            manga={manga}
            mangaRef={mangaRef}
            chapterName={chapterName}
            position={position}
            total={total}
            next={nextChapter}
            nextTitleHidden={nextTitleHidden}
          />
        </div>
      </main>
    </>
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
    <div ref={(element) => register(index, element)} data-index={index} className="scroll-mt-[env(safe-area-inset-top)] bg-(--page-tone)">
      {status === "error" ? (
        <div className="flex aspect-[2/3] flex-col items-center justify-center gap-3 bg-surface text-ink-muted">
          <ImageOff aria-hidden className="size-8" />
          <p>La página {index + 1} no cargó</p>
          <Button variant="primary" onClick={retry}>
            Volver a cargar
          </Button>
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
          className={cn("mx-auto block w-full [mix-blend-mode:var(--page-blend)]", status === "loading" && "aspect-[2/3] bg-surface-muted")}
        />
      )}
    </div>
  );
});
