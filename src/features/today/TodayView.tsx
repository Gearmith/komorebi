"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Puzzle, SlidersHorizontal } from "lucide-react";
import { Cover } from "@/components/manga/Cover";
import { ChapterTitle } from "@/components/manga/ChapterTitle";
import { MangaCard, MangaRow, SectionHeading, Shelf } from "@/components/manga/MangaList";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { ClockStrip } from "@/components/shell/ClockStrip";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { formatChapterDate, splitChapterName } from "@/core/chapters/name";
import { isChapterRead, mangaKey } from "@/core/library/library";
import { alsoReading, followedManga, newChapters, notStarted, type NewChapter, type SeriesDigests } from "@/core/library/series";
import type { Favorite, Progress } from "@/core/library/types";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { sourceUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { loadPages } from "@/lib/saved-chapters";
import { checkSeries, useSeries } from "@/lib/series-store";
import { apiGetAndStore, preloadApi } from "@/lib/stored-responses";
import { ContinueHero } from "./ContinueHero";

/** New chapters shown as covers; the rest go in rows. */
const NEW_ON_SHELF = 6;
const NEW_IN_ROWS = 12;
/** The whole list is in the library. */
const READING_LIMIT = 6;
const WAITING_LIMIT = 12;
/** The screen and its covers come first. */
const CHECK_AFTER_MS = 1500;

export function TodayView() {
  return useLibraryReady() ? <Today /> : <TodaySkeleton />;
}

/** Only in the browser: it depends on the library and on what day it is. */
function Today() {
  const library = useLibrary();
  const series = useSeries();
  const [now] = useState(() => Date.now());

  // Most visits continue the last manga: have its chapter ready before the tap.
  const latest = library.progress[0];
  const latestSource = library.sources.find((source) => source.key === latest?.sourceKey);
  const pagesUrl = latest && latestSource ? sourceUrl("pages", latestSource, { chapter: latest.chapterId }) : null;
  const mangaUrl = latest && latestSource ? sourceUrl("manga", latestSource, { id: latest.mangaId }) : null;
  useEffect(() => {
    if (pagesUrl) preloadApi(pagesUrl, loadPages);
    if (mangaUrl) preloadApi(mangaUrl, apiGetAndStore);
  }, [pagesUrl, mangaUrl]);

  const followed = JSON.stringify(followedManga(library).map(mangaKey).sort());
  useEffect(() => {
    const leaving = new AbortController();
    const timer = setTimeout(() => void checkSeries(followedManga(library), library.sources, leaving.signal), CHECK_AFTER_MS);
    return () => {
      clearTimeout(timer);
      leaving.abort();
    };
    // Runs again only when the list of followed manga changes, not on every page read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followed]);

  const fresh = newChapters(library, series, now);
  const reading = alsoReading(library, series).slice(0, READING_LIMIT);
  // A favorite with a new chapter is already above.
  const announced = new Set(fresh.slice(0, NEW_ON_SHELF + NEW_IN_ROWS).map(({ manga }) => mangaKey(manga)));
  const waiting = notStarted(library).filter((manga) => !announced.has(mangaKey(manga))).slice(0, WAITING_LIMIT);
  return (
    <div className="min-h-dvh pb-[calc(var(--bottom)+6rem)]">
      {latest ? (
        <>
          <ContinueHero entry={latest} />
          <ClockStrip />
          <div aria-hidden className="clock-veil pointer-events-none fixed inset-x-0 top-0 z-20" />
        </>
      ) : (
        <ClockStrip className="bg-bg" />
      )}
      <header
        className={cn(
          "flex items-center justify-between px-5",
          latest ? "absolute inset-x-0 top-[calc(var(--top)+0.25rem)] text-white" : "pt-[calc(var(--top)+1.1875rem)]",
        )}
      >
        <h1 className="font-display text-[2.125rem] leading-[2.5625rem] font-bold tracking-[-0.015em]">Hoy</h1>
        <Link href="/settings" aria-label="Ajustes" className={cn("pressable flex size-11 items-center justify-center rounded-full", latest ? "glass-dark" : "bg-surface-muted")}>
          <SlidersHorizontal aria-hidden className="size-5.5" />
        </Link>
      </header>

      <div className="mx-auto max-w-2xl px-5 pt-5">
        {!latest && <Welcome hasSources={library.sources.length > 0} />}
        {fresh.length > 0 && <NewChapters fresh={fresh} now={now} />}
        {reading.length > 0 && <AlsoReading entries={reading} />}
        {waiting.length > 0 && <NotStarted favorites={waiting} series={series} />}
      </div>
    </div>
  );
}

function Welcome({ hasSources }: { hasSources: boolean }) {
  return hasSources ? (
    <EmptyState
      icon={<BookOpen className="size-10" strokeWidth={1.6} />}
      title="Todavía no lees nada"
      action={
        <Link href="/discover" className={buttonClasses("primary", "lg")}>
          Buscar un manga
        </Link>
      }
    >
      Lo que empieces a leer aparece aquí, en la página donde lo dejaste.
    </EmptyState>
  ) : (
    <EmptyState
      icon={<Puzzle className="size-10" strokeWidth={1.6} />}
      title="Te damos la bienvenida a Komorebi"
      action={
        <Link href="/sources" className={buttonClasses("primary", "lg")}>
          Agregar la primera fuente
        </Link>
      }
    >
      Agrega un repositorio y elige las fuentes que quieres leer.
    </EmptyState>
  );
}

function NewChapters({ fresh, now }: { fresh: NewChapter[]; now: number }) {
  const library = useLibrary();
  const rows = fresh.slice(NEW_ON_SHELF, NEW_ON_SHELF + NEW_IN_ROWS);
  return (
    <section aria-labelledby="new-heading" className="mb-3">
      <SectionHeading id="new-heading">Capítulos nuevos</SectionHeading>
      <Shelf label="Capítulos nuevos">
        {fresh.slice(0, NEW_ON_SHELF).map(({ manga, chapter }) => (
          <li key={mangaKey(manga)} className="w-33 shrink-0 snap-start">
            <MangaCard manga={manga} tag={chapter.number === null ? "Nuevo" : `Cap. ${chapter.number}`} />
          </li>
        ))}
      </Shelf>
      {rows.length > 0 && (
        <ul aria-label="Más capítulos nuevos">
          {rows.map(({ manga, chapter }) => (
            <MangaRow key={mangaKey(manga)} manga={manga}>
              <p className="mt-0.5 line-clamp-2 text-[0.9375rem] leading-5">
                <ChapterTitle name={chapter.name} hidden={library.settings.hideUnreadTitles && !isChapterRead(library, manga, chapter.id)} />
              </p>
              <p className="mt-0.5 text-[0.8125rem] leading-4.5 text-ink-muted">{formatChapterDate(chapter.date, now)}</p>
            </MangaRow>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The other manga being read. Each cover opens the reader where it was left. */
function AlsoReading({ entries }: { entries: Progress[] }) {
  return (
    <section aria-labelledby="reading-heading" className="mb-3">
      <SectionHeading id="reading-heading">También estás leyendo</SectionHeading>
      <Shelf label="También estás leyendo">
        {entries.map((entry) => {
          const { label } = splitChapterName(entry.chapterName);
          const page = `Página ${entry.page + 1} de ${entry.pageCount}`;
          return (
            <li key={mangaKey(entry)} className="w-33 shrink-0 snap-start">
              <ReaderLink manga={entry} chapterId={entry.chapterId} aria-label={`Continuar ${entry.title}, ${label}, ${page}`} className="pressable block">
                <Cover url={entry.coverUrl} referer={entry.imageReferer} />
                <ProgressBar value={(entry.page + 1) / Math.max(entry.pageCount, 1)} className="mt-2.5" />
                <p className="mt-1.5 truncate font-display text-base leading-5 font-semibold">{entry.title}</p>
                <p className="mt-0.5 truncate text-[0.8125rem] leading-4.5 text-ink-muted">{label}</p>
              </ReaderLink>
            </li>
          );
        })}
      </Shelf>
    </section>
  );
}

function NotStarted({ favorites, series }: { favorites: Favorite[]; series: SeriesDigests }) {
  return (
    <section aria-labelledby="start-heading">
      <SectionHeading id="start-heading">Para empezar</SectionHeading>
      <Shelf label="Para empezar">
        {favorites.map((manga) => {
          const total = series[mangaKey(manga)]?.total;
          return (
            <li key={mangaKey(manga)} className="w-33 shrink-0 snap-start">
              <MangaCard manga={manga}>
                <p className="mt-2 line-clamp-2 font-display text-base leading-5 font-semibold">{manga.title}</p>
                {total && <p className="mt-0.5 text-[0.8125rem] leading-4.5 text-ink-muted tabular-nums">{total === 1 ? "1 capítulo" : `${total} capítulos`}</p>}
              </MangaCard>
            </li>
          );
        })}
      </Shelf>
    </section>
  );
}

function TodaySkeleton() {
  return (
    <div role="status" aria-label="Cargando" className="appear-late min-h-dvh">
      <Skeleton className="h-[75dvh] w-full rounded-none" />
    </div>
  );
}
