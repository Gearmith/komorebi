"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BookOpen, Heart, Puzzle } from "lucide-react";
import { MangaCard, MangaGrid, MangaGridSkeleton } from "@/components/manga/MangaCard";
import { PageHeader } from "@/components/shell/AppShell";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { findProgress, mangaKey } from "@/core/library/library";
import { sourceUrl } from "@/lib/api";
import { mangaHref, readerHref } from "@/lib/routes";
import { preloadApi } from "@/lib/stored-responses";
import { useLibrary, useLibraryReady } from "./store";

const CONTINUE_READING_LIMIT = 12;

export function LibraryView() {
  const library = useLibrary();
  const ready = useLibraryReady();

  // Most visits continue the last manga: have its chapter ready before the tap.
  const latest = library.progress[0];
  const latestSource = library.sources.find((source) => source.key === latest?.sourceKey);
  const pagesUrl = latest && latestSource ? sourceUrl("pages", latestSource, { chapter: latest.chapterId }) : null;
  const mangaUrl = latest && latestSource ? sourceUrl("manga", latestSource, { id: latest.mangaId }) : null;
  useEffect(() => {
    if (pagesUrl) preloadApi(pagesUrl, { store: false });
    if (mangaUrl) preloadApi(mangaUrl, { store: true });
  }, [pagesUrl, mangaUrl]);

  if (!ready) {
    return (
      <>
        <PageHeader title="Library" />
        <MangaGridSkeleton count={6} />
      </>
    );
  }

  const { sources, favorites, progress } = library;
  if (sources.length === 0 && favorites.length === 0 && progress.length === 0) {
    return (
      <>
        <PageHeader title="Library" />
        <EmptyState
          icon={<Puzzle className="size-6" />}
          title="Welcome to Komorebi"
          action={
            <Link href="/sources" className={buttonClasses("primary")}>
              Add your first source
            </Link>
          }
        >
          Start by adding a source repository. Then pick the sources you want to read from.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Library" />

      {progress.length > 0 && (
        <section aria-labelledby="continue-heading" className="mb-10">
          <h2 id="continue-heading" className="mb-3 font-display text-xl font-medium">
            Continue reading
          </h2>
          <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
            {progress.slice(0, CONTINUE_READING_LIMIT).map((entry) => (
              <li key={mangaKey(entry)} className="w-28 shrink-0 snap-start sm:w-36">
                <MangaCard
                  href={readerHref(entry, entry.chapterId)}
                  title={entry.title}
                  coverUrl={entry.coverUrl}
                  imageReferer={entry.imageReferer}
                  caption={`${entry.chapterName} · page ${entry.page + 1} of ${entry.pageCount}`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="favorites-heading">
        <h2 id="favorites-heading" className="mb-3 font-display text-xl font-medium">
          Favorites
        </h2>
        {favorites.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-6" />}
            title="No favorites yet"
            action={
              <Link href="/discover" className={buttonClasses("primary")}>
                <BookOpen aria-hidden className="size-4" />
                Discover manga
              </Link>
            }
          >
            Tap the heart on any manga to keep it here.
          </EmptyState>
        ) : (
          <MangaGrid label="Favorites">
            {favorites.map((favorite) => (
              <li key={mangaKey(favorite)}>
                <MangaCard
                  href={mangaHref(favorite)}
                  title={favorite.title}
                  coverUrl={favorite.coverUrl}
                  imageReferer={favorite.imageReferer}
                  caption={findProgress(library, favorite)?.chapterName}
                />
              </li>
            ))}
          </MangaGrid>
        )}
      </section>
    </>
  );
}
