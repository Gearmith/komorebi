"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { BackLink } from "@/components/shell/BackLink";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Feedback";
import { findProgress } from "@/core/library/library";
import type { LibraryManga, MangaRef } from "@/core/library/types";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { apiGet, describeError, sourceUrl, type MangaResponse, type PagesResponse } from "@/lib/api";
import { mangaHref } from "@/lib/routes";
import { preloadApi, useStoredApi } from "@/lib/stored-responses";
import { ChapterReader } from "./ChapterReader";

const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

/** Loads a chapter and hands it to the reader. Always dark, whatever the app theme. */
export function ReaderView() {
  const params = useSearchParams();
  const library = useLibrary();
  const ready = useLibraryReady();
  const mangaRef: MangaRef = { sourceKey: params.get("s") ?? "", mangaId: params.get("m") ?? "" };
  const chapterId = params.get("c") ?? "";
  const source = library.sources.find((candidate) => candidate.key === mangaRef.sourceKey);
  const canLoad = Boolean(source && mangaRef.mangaId && chapterId);

  const manga = useStoredApi<MangaResponse>(canLoad && source ? sourceUrl("manga", source, { id: mangaRef.mangaId }) : null);
  const pages = useSWR<PagesResponse>(canLoad && source ? sourceUrl("pages", source, { chapter: chapterId }) : null, apiGet, SWR_OPTIONS);

  const chapters = manga.data?.chapters ?? [];
  const chapterIndex = chapters.findIndex((chapter) => chapter.id === chapterId);
  // Chapters are listed newest first: the next one to read sits before the current one.
  const nextChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const nextPagesUrl = source && nextChapter ? sourceUrl("pages", source, { chapter: nextChapter.id }) : null;
  const pagesLoaded = Boolean(pages.data);
  useEffect(() => {
    // After this chapter, not along with it: its own pages come first.
    if (pagesLoaded && nextPagesUrl) preloadApi(nextPagesUrl, { store: false });
  }, [pagesLoaded, nextPagesUrl]);

  if (!ready || (canLoad && pages.isLoading)) {
    return (
      <ReaderFrame>
        <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 text-reader-muted">
          <LoaderCircle aria-hidden className="size-7 animate-spin" />
          Loading chapter
        </div>
      </ReaderFrame>
    );
  }

  if (!canLoad) {
    return (
      <ReaderMessage backHref="/">
        <Notice tone="danger" title="This chapter cannot be opened">
          Its source is not installed anymore. Add the source again from Sources.
        </Notice>
      </ReaderMessage>
    );
  }

  if (pages.error || !pages.data) {
    return (
      <ReaderMessage backHref={mangaHref(mangaRef)}>
        <Notice tone="danger" title="Could not load this chapter" action={<Button size="sm" onClick={() => pages.mutate()}>Try again</Button>}>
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

  const chapterName = chapters[chapterIndex]?.name ?? (saved?.chapterId === chapterId ? saved.chapterName : "Chapter");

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
        previousChapter={chapterIndex >= 0 ? (chapters[chapterIndex + 1] ?? null) : null}
      />
    </ReaderFrame>
  );
}

function ReaderFrame({ children }: { children: ReactNode }) {
  return (
    <div data-theme="dark" className="min-h-dvh bg-reader-bg text-reader-ink">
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
          <BackLink href={backHref} className={buttonClasses("secondary")}>
            <ArrowLeft aria-hidden className="size-4" />
            Go back
          </BackLink>
        </div>
      </main>
    </ReaderFrame>
  );
}
