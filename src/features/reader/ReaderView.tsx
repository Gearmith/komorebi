"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { ChevronLeft, LoaderCircle } from "lucide-react";
import { BackLink } from "@/components/shell/BackLink";
import { ClockStrip } from "@/components/shell/ClockStrip";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Feedback";
import { chaptersToKeep } from "@/core/chapters/policy";
import { findProgress, isChapterRead, mangaKey } from "@/core/library/library";
import type { LibraryManga, MangaRef } from "@/core/library/types";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaResponse, type PagesResponse } from "@/lib/api";
import { mangaHref } from "@/lib/routes";
import { loadPages, saveChapters } from "@/lib/saved-chapters";
import { preloadApi, useStoredApi } from "@/lib/stored-responses";
import { leaveReader } from "@/lib/view-motion";
import { ChapterReader } from "./ChapterReader";
import { paperAttributes } from "./paper";

/** The pages in view come first, and a chapter opened by mistake is not saved. */
const SAVE_AFTER_MS = 4000;
const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

/** Loads a chapter and hands it to the reader. */
export function ReaderView() {
  const params = useSearchParams();
  const library = useLibrary();
  const ready = useLibraryReady();
  const mangaRef: MangaRef = { sourceKey: params.get("s") ?? "", mangaId: params.get("m") ?? "" };
  const chapterId = params.get("c") ?? "";
  const source = library.sources.find((candidate) => candidate.key === mangaRef.sourceKey);
  const canLoad = Boolean(source && mangaRef.mangaId && chapterId);

  const manga = useStoredApi<MangaResponse>(canLoad && source ? sourceUrl("manga", source, { id: mangaRef.mangaId }) : null);
  const pages = useSWR<PagesResponse>(canLoad && source ? sourceUrl("pages", source, { chapter: chapterId }) : null, loadPages, SWR_OPTIONS);

  const chapters = manga.data?.chapters ?? [];
  const chapterIndex = chapters.findIndex((chapter) => chapter.id === chapterId);
  // Chapters are listed newest first: the next one to read sits before the current one.
  const nextChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const nextPagesUrl = source && nextChapter ? sourceUrl("pages", source, { chapter: nextChapter.id }) : null;
  const pagesLoaded = Boolean(pages.data);
  useEffect(() => {
    // After this chapter, not along with it: its own pages come first.
    if (pagesLoaded && nextPagesUrl) preloadApi(nextPagesUrl, loadPages);
  }, [pagesLoaded, nextPagesUrl]);

  // Keep this chapter and the next ones on the device, in reading order.
  const toSave = source
    ? chaptersToKeep(chapters, chapterId, library.settings.chaptersAhead).map((id) => ({
        mangaKey: mangaKey(mangaRef),
        chapterId: id,
        pagesUrl: sourceUrl("pages", source, { chapter: id }),
      }))
    : [];
  const saveRequest = pagesLoaded && toSave.length > 0 ? JSON.stringify(toSave) : null;
  useEffect(() => {
    if (!saveRequest) return;
    const leaving = new AbortController();
    const timer = setTimeout(() => void saveChapters(JSON.parse(saveRequest), leaving.signal), SAVE_AFTER_MS);
    return () => {
      clearTimeout(timer);
      leaving.abort();
    };
  }, [saveRequest]);

  if (!ready || (canLoad && pages.isLoading)) {
    return (
      <ReaderFrame>
        <div role="status" className="appear-late flex min-h-dvh flex-col items-center justify-center gap-3 text-ink-muted">
          <LoaderCircle aria-hidden className="size-7 animate-spin" />
          Cargando capítulo
        </div>
      </ReaderFrame>
    );
  }

  if (!canLoad) {
    return (
      <ReaderMessage backHref="/">
        <Notice tone="danger" title="No se puede abrir este capítulo">
          Su fuente ya no está instalada. Agrégala de nuevo desde Fuentes.
        </Notice>
      </ReaderMessage>
    );
  }

  if (pages.error || !pages.data) {
    return (
      <ReaderMessage backHref={mangaHref(mangaRef)}>
        <Notice tone="danger" title="No se pudo cargar este capítulo" action={<Button size="sm" onClick={() => pages.mutate()}>Reintentar</Button>}>
          {describeError(pages.error)}
        </Notice>
      </ReaderMessage>
    );
  }

  // The library already knows favorites and manga in progress, so the reader
  // can work before (or without) the manga details.
  const saved = findProgress(library, mangaRef);
  const known = library.favorites.find((favorite) => favorite.sourceKey === mangaRef.sourceKey && favorite.mangaId === mangaRef.mangaId) ?? saved;
  const libraryManga: LibraryManga | null = manga.data
    ? { ...mangaRef, title: manga.data.manga.title, coverUrl: manga.data.manga.coverUrl, imageReferer: manga.data.imageReferer }
    : known
      ? { ...mangaRef, title: known.title, coverUrl: known.coverUrl, imageReferer: known.imageReferer }
      : null;

  // For a chapter opened again: the first one after it that waits to be read.
  const nextUnread = chapters.slice(0, Math.max(chapterIndex, 0)).findLast((chapter) => !isChapterRead(library, mangaRef, chapter.id)) ?? null;

  const chapterName = chapters[chapterIndex]?.name ?? (saved?.chapterId === chapterId ? saved.chapterName : "Capítulo");

  return (
    <ReaderFrame>
      <ChapterReader
        key={chapterId}
        manga={libraryManga}
        mangaRef={mangaRef}
        chapterId={chapterId}
        chapterName={chapterName}
        pages={pages.data.pages}
        imageReferer={pages.data.imageReferer}
        nextChapter={nextChapter}
        nextUnread={nextUnread}
        position={chapterIndex >= 0 ? chapters.length - chapterIndex : null}
        total={chapters.length}
        previousChapter={chapterIndex >= 0 ? (chapters[chapterIndex + 1] ?? null) : null}
      />
    </ReaderFrame>
  );
}

function ReaderFrame({ children }: { children: ReactNode }) {
  const { paper } = useLibrary().settings;
  return (
    <div data-reader="" {...paperAttributes(paper)} className="min-h-dvh bg-paper text-ink transition-colors duration-200">
      <ClockStrip className="bg-black" />
      {/* The clock keeps a black strip of its own, whatever the paper. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)] bg-black" />
      {children}
    </div>
  );
}

function ReaderMessage({ backHref, children }: { backHref: string; children: ReactNode }) {
  return (
    <ReaderFrame>
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4">
        {children}
        <div>
          <BackLink href={backHref} leave={leaveReader} className={buttonClasses("secondary")}>
            <ChevronLeft aria-hidden className="size-4" />
            Volver
          </BackLink>
        </div>
      </main>
    </ReaderFrame>
  );
}
