"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownWideNarrow, BookOpen } from "lucide-react";
import { ChapterTitle } from "@/components/manga/ChapterTitle";
import { MangaCard, MangaGridSkeleton, MangaRow, SectionHeading, Shelf } from "@/components/manga/MangaList";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { SheetPage } from "@/components/shell/SheetPage";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { PlayIcon } from "@/components/ui/Icons";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { countRead, mangaKey } from "@/core/library/library";
import { followedManga } from "@/core/library/series";
import type { MangaRef } from "@/core/library/types";
import { useSeries } from "@/lib/series-store";
import { useLibrary, useLibraryReady } from "./store";

const CONTINUE_READING_LIMIT = 5;

export function LibraryView() {
  const library = useLibrary();
  const ready = useLibraryReady();
  const series = useSeries();
  const [byTitle, setByTitle] = useState(false);

  if (!ready) {
    return (
      <SheetPage title="Biblioteca">
        <div className="mt-5">
          <MangaGridSkeleton count={6} />
        </div>
      </SheetPage>
    );
  }

  const { favorites, progress } = library;
  const all = followedManga(library);
  if (all.length === 0) {
    return (
      <SheetPage title="Biblioteca">
        <EmptyState
          icon={<BookOpen className="size-10" strokeWidth={1.6} />}
          title="Todavía no lees nada"
          action={
            <Link href="/discover" className={buttonClasses("primary", "lg")}>
              Buscar un manga
            </Link>
          }
        >
          Lo que leas y lo que marques con la estrella queda aquí.
        </EmptyState>
      </SheetPage>
    );
  }

  /** Chapters read out of the known total; `null` while the total is not known. */
  const reading = (ref: MangaRef) => {
    const total = series[mangaKey(ref)]?.total;
    if (!total) return null;
    const read = Math.min(countRead(library, ref), total);
    return { value: read / total, label: read === total ? "Al día" : `${read} de ${total}` };
  };
  const sorted = byTitle ? all.toSorted((a, b) => a.title.localeCompare(b.title, "es")) : all;

  return (
    <SheetPage
      title="Biblioteca"
      actions={
        <button
          type="button"
          aria-pressed={byTitle}
          aria-label="Ordenar por título"
          onClick={() => setByTitle(!byTitle)}
          className="pressable flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-muted aria-pressed:text-accent"
        >
          <ArrowDownWideNarrow aria-hidden className="size-5.5" />
        </button>
      }
    >
      {progress.length > 0 && (
        <section aria-labelledby="continue-heading" className="mt-3.5">
          <SectionHeading id="continue-heading">Seguir leyendo</SectionHeading>
          <ul className="mt-2">
            {progress.slice(0, CONTINUE_READING_LIMIT).map((entry) => {
              const read = reading(entry);
              return (
                <MangaRow
                  key={mangaKey(entry)}
                  manga={entry}
                  coverClassName="w-18 [--cover-radius:0.5rem]"
                  action={
                    <ReaderLink
                      manga={entry}
                      chapterId={entry.chapterId}
                      aria-label={`Continuar ${entry.title}`}
                      className="pressable flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-muted"
                    >
                      <PlayIcon className="ml-0.5 h-4 w-3.5" />
                    </ReaderLink>
                  }
                >
                  <p className="mt-0.5 line-clamp-2 text-[0.9375rem] leading-5">
                    <ChapterTitle name={entry.chapterName} />
                  </p>
                  <ProgressBar value={read?.value ?? (entry.page + 1) / Math.max(entry.pageCount, 1)} className="mt-2 mb-1" />
                  <p className="text-[0.8125rem] leading-4.5 text-ink-muted tabular-nums">
                    {read ? `${read.label}${read.value < 1 ? " leídos" : ""}` : `Página ${entry.page + 1} de ${entry.pageCount}`}
                  </p>
                </MangaRow>
              );
            })}
          </ul>
        </section>
      )}

      {favorites.length > 0 && (
        <section aria-labelledby="favorites-heading" className="mt-5">
          <SectionHeading id="favorites-heading">Favoritos</SectionHeading>
          <Shelf label="Favoritos">
            {favorites.map((favorite) => {
              const read = reading(favorite);
              return (
                <li key={mangaKey(favorite)} className="w-28 shrink-0 snap-start [--cover-radius:0.5rem]">
                  <MangaCard manga={favorite}>
                    {read && (
                      <>
                        <ProgressBar value={read.value} className="mt-2.5" />
                        <p className="mt-1 text-[0.8125rem] leading-4.5 text-ink-muted tabular-nums">{read.label}</p>
                      </>
                    )}
                    {!read && <p className="mt-2 line-clamp-2 text-[0.8125rem] leading-4.5 text-ink-muted">{favorite.title}</p>}
                  </MangaCard>
                </li>
              );
            })}
          </Shelf>
        </section>
      )}

      <section aria-labelledby="all-heading" className="mt-3">
        <SectionHeading id="all-heading" action={<span className="text-[0.8125rem] text-ink-muted">{byTitle ? "Por título" : "Por lectura"}</span>}>
          Todas las series
        </SectionHeading>
        <ul className="mt-2">
          {sorted.map((manga) => (
            <MangaRow key={mangaKey(manga)} manga={manga} coverClassName="w-10 [--cover-radius:0.3125rem]">
              <p className="text-[0.8125rem] leading-4.5 text-ink-muted tabular-nums">{reading(manga)?.label ?? "Sin leer"}</p>
            </MangaRow>
          ))}
        </ul>
      </section>
    </SheetPage>
  );
}
