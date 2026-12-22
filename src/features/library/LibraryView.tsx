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
import { loadPages } from "@/lib/saved-chapters";
import { apiGetAndStore, preloadApi } from "@/lib/stored-responses";
import { ContinueCard } from "./ContinueCard";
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
    if (pagesUrl) preloadApi(pagesUrl, loadPages);
    if (mangaUrl) preloadApi(mangaUrl, apiGetAndStore);
  }, [pagesUrl, mangaUrl]);

  if (!ready) {
    return (
      <>
        <PageHeader title="Biblioteca" />
        <MangaGridSkeleton count={6} />
      </>
    );
  }

  const { sources, favorites, progress } = library;
  const others = progress.slice(1, CONTINUE_READING_LIMIT);
  if (sources.length === 0 && favorites.length === 0 && progress.length === 0) {
    return (
      <>
        <PageHeader title="Biblioteca" />
        <EmptyState
          icon={<Puzzle className="size-6" />}
          title="Te damos la bienvenida a Komorebi"
          action={
            <Link href="/sources" className={buttonClasses("primary")}>
              Agregar la primera fuente
            </Link>
          }
        >
          Agrega un repositorio y elige las fuentes que quieres leer.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Biblioteca" />

      {latest && (
        <section aria-labelledby="continue-heading" className="mb-10">
          <h2 id="continue-heading" className="sr-only">
            Seguir leyendo
          </h2>
          <ContinueCard entry={latest} />
          {others.length > 0 && (
            <ul aria-label="Otros mangas que estás leyendo" className="-mx-4 mt-5 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8">
              {others.map((entry) => (
                <li key={mangaKey(entry)} className="w-28 shrink-0 snap-start sm:w-36">
                  <MangaCard manga={entry} chapterId={entry.chapterId} caption={entry.chapterName} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="favorites-heading">
        <h2 id="favorites-heading" className="mb-3 font-display text-xl font-medium">
          Favoritos
        </h2>
        {favorites.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-6" />}
            title="Aún no tienes favoritos"
            action={
              <Link href="/discover" className={buttonClasses("primary")}>
                <BookOpen aria-hidden className="size-4" />
                Descubrir mangas
              </Link>
            }
          >
            Toca el corazón de un manga para guardarlo aquí.
          </EmptyState>
        ) : (
          <MangaGrid label="Favoritos">
            {favorites.map((favorite) => (
              <li key={mangaKey(favorite)}>
                <MangaCard manga={favorite} caption={findProgress(library, favorite)?.chapterName} />
              </li>
            ))}
          </MangaGrid>
        )}
      </section>
    </>
  );
}
