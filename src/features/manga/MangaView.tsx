"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDownUp, ArrowLeft, BookOpen, ExternalLink, Puzzle } from "lucide-react";
import { Cover, CoverGlow } from "@/components/manga/Cover";
import { FavoriteButton } from "@/components/manga/FavoriteButton";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { BackLink } from "@/components/shell/BackLink";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge, EmptyState, Notice, Skeleton } from "@/components/ui/Feedback";
import { isBrowsingPage } from "@/core/navigation/trail";
import { findProgress, isFavorite, mangaKey, toggleFavorite } from "@/core/library/library";
import type { InstalledSource, MangaRef } from "@/core/library/types";
import { updateLibrary, useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { loadPages, useSavedChapters } from "@/lib/saved-chapters";
import { preloadApi, useStoredApi } from "@/lib/stored-responses";
import { leaveManga, openedManga } from "@/lib/view-motion";
import { ChapterList } from "./ChapterList";

const NOTICEABLE_WAIT_MS = 250;

export function MangaView() {
  const params = useSearchParams();
  const library = useLibrary();
  const ready = useLibraryReady();
  const ref: MangaRef = { sourceKey: params.get("s") ?? "", mangaId: params.get("m") ?? "" };
  const source = library.sources.find((candidate) => candidate.key === ref.sourceKey);

  if (!ready) return <MangaSkeleton />;
  if (!source || !ref.mangaId) {
    return (
      <EmptyState
        icon={<Puzzle className="size-6" />}
        title="Fuente no instalada"
        action={
          <Link href="/sources" className={buttonClasses("primary")}>
            Ir a Fuentes
          </Link>
        }
      >
        Este manga es de una fuente que ya no está instalada. Vuelve a agregarla para seguir leyendo.
      </EmptyState>
    );
  }
  return <MangaDetails key={`${ref.sourceKey}:${ref.mangaId}`} source={source} mangaRef={ref} />;
}

function MangaDetails({ source, mangaRef }: { source: InstalledSource; mangaRef: MangaRef }) {
  const library = useLibrary();
  const [expanded, setExpanded] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(false);
  const { data, error, retry } = useStoredApi<MangaResponse>(sourceUrl("manga", source, { id: mangaRef.mangaId }));
  const saved = useSavedChapters();
  // Details that were ready are simply there; only the ones waited for make an entrance.
  const [waited, setWaited] = useState(false);
  const hasData = data !== undefined;
  useEffect(() => {
    if (hasData) return;
    const timer = setTimeout(() => setWaited(true), NOTICEABLE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [hasData]);
  const entrance = waited ? "animate-rise" : undefined;

  const favorite = isFavorite(library, mangaRef);
  const progress = findProgress(library, mangaRef);
  // What the app already knows shows at once, while the source answers.
  const [known] = useState(() => openedManga(mangaRef) ?? library.favorites.find((entry) => mangaKey(entry) === mangaKey(mangaRef)) ?? progress);

  // The main button opens this chapter: have its pages ready before the tap.
  const startChapterId = progress?.chapterId ?? data?.chapters.at(-1)?.id;
  const startPagesUrl = data && startChapterId ? sourceUrl("pages", source, { chapter: startChapterId }) : null;
  useEffect(() => {
    if (startPagesUrl) preloadApi(startPagesUrl, loadPages);
  }, [startPagesUrl]);

  const title = data?.manga.title ?? known?.title;
  // The cover stays the one it opened with, so it never changes under the reader's eyes.
  const coverUrl = known?.coverUrl || data?.manga.coverUrl || "";
  const imageReferer = known?.coverUrl ? known.imageReferer : (data?.imageReferer ?? "");

  if (!title) {
    if (!error) return <MangaSkeleton />;
    return <LoadError error={error} retry={retry} />;
  }

  const manga = data?.manga;
  const chapters = data?.chapters ?? [];
  const resumeChapter = chapters.find((chapter) => chapter.id === progress?.chapterId);
  const startChapter = resumeChapter ?? chapters.at(-1);
  const orderedChapters = oldestFirst ? [...chapters].reverse() : chapters;

  const onToggleFavorite = () => {
    if (!data) return;
    updateLibrary((state) =>
      toggleFavorite(state, { ...mangaRef, title: data.manga.title, coverUrl: data.manga.coverUrl, imageReferer: data.imageReferer }, Date.now()),
    );
  };

  return (
    <article className="relative isolate">
      {/* The cover lights the top of the page and fades into the paper. */}
      <div aria-hidden className="cover-glow absolute -inset-x-4 -top-6 -z-10 h-96 sm:-inset-x-8 md:-top-10">
        <CoverGlow url={coverUrl} referer={imageReferer} />
        <div className="absolute inset-0 bg-bg/75" />
      </div>

      <BackLink href="/" leave={leaveManga} accepts={isBrowsingPage} className={cn(buttonClasses("ghost", "sm"), "mb-4 -ml-3")}>
        <ArrowLeft aria-hidden className="size-4" />
        Volver
      </BackLink>

      <header className="mb-10 max-w-3xl">
        <div className="flex items-end gap-4 sm:gap-8">
          <Cover
            data-manga-cover=""
            url={coverUrl}
            referer={imageReferer}
            alt={`Portada de ${title}`}
            priority
            className="w-32 shrink-0 shadow-soft sm:w-48"
          />
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="font-display text-2xl leading-tight font-medium tracking-tight text-balance break-words sm:text-4xl">{title}</h1>
            {manga?.author && <p className="mt-1.5">{manga.author}</p>}
            <p className="mt-1.5 text-sm">{[source.name, manga?.status].filter(Boolean).join(" · ")}</p>
          </div>
        </div>

        {manga ? (
          <div className={entrance}>
            <div className="mt-6 flex gap-2">
              {startChapter && (
                <ReaderLink manga={mangaRef} chapterId={startChapter.id} className={cn(buttonClasses("primary"), "min-w-0 flex-1 sm:flex-none")}>
                  <BookOpen aria-hidden className="size-4 shrink-0" />
                  <span className="truncate">{resumeChapter ? `Continuar · ${resumeChapter.name}` : "Empezar a leer"}</span>
                </ReaderLink>
              )}
              <FavoriteButton favorite={favorite} onToggle={onToggleFavorite} />
              <a
                href={manga.url}
                target="_blank"
                rel="noreferrer noopener"
                aria-label="Abrir en el sitio"
                title="Abrir en el sitio"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface transition-colors duration-200 hover:bg-surface-muted"
              >
                <ExternalLink aria-hidden className="size-5" />
              </a>
            </div>

            {manga.genres.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {manga.genres.slice(0, 8).map((genre) => (
                  <Badge key={genre}>{genre}</Badge>
                ))}
              </div>
            )}

            {manga.description && (
              <div className="mt-5 max-w-prose">
                <p className={cn("whitespace-pre-line text-ink-muted", !expanded && "line-clamp-4")}>{manga.description}</p>
                {manga.description.length > 280 && (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                    className="mt-1 min-h-11 cursor-pointer text-sm font-medium text-accent-strong hover:underline"
                  >
                    {expanded ? "Ver menos" : "Ver más"}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          !error && <DetailsSkeleton />
        )}
      </header>

      {error ? <LoadError error={error} retry={retry} /> : null}
      {data && (
      <section className={entrance} aria-labelledby="chapters-heading">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="chapters-heading" className="font-display text-xl font-medium">
            Capítulos <span className="text-base font-normal text-ink-muted">({chapters.length})</span>
          </h2>
          {chapters.length > 1 && (
            <Button size="sm" variant="ghost" icon={<ArrowDownUp aria-hidden className="size-4" />} onClick={() => setOldestFirst(!oldestFirst)}>
              {oldestFirst ? "Más antiguos" : "Más recientes"}
            </Button>
          )}
        </div>

        {chapters.length === 0 ? (
          <Notice>Esta fuente no tiene capítulos legibles de este manga en {source.lang}.</Notice>
        ) : (
          <ChapterList
            // A new order starts again from the first rows.
            key={String(oldestFirst)}
            chapters={orderedChapters}
            sourceKey={mangaRef.sourceKey}
            mangaId={mangaRef.mangaId}
            readChapters={library.readChapters[mangaKey(mangaRef)] ?? []}
            savedChapters={saved.filter((chapter) => chapter.mangaKey === mangaKey(mangaRef)).map((chapter) => chapter.chapterId)}
            resume={progress ? { chapterId: progress.chapterId, label: `Página ${progress.page + 1} de ${progress.pageCount}` } : null}
          />
        )}
      </section>
      )}
    </article>
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Notice tone="danger" title="No se pudo cargar este manga" action={<Button size="sm" onClick={retry}>Reintentar</Button>}>
      {describeError(error)}
    </Notice>
  );
}

function DetailsSkeleton() {
  return (
    <div role="status" aria-label="Cargando manga" className="appear-late mt-6 flex flex-col gap-5">
      <Skeleton className="h-11 w-full rounded-full sm:w-64" />
      <Skeleton className="h-24 w-full max-w-prose" />
    </div>
  );
}

function MangaSkeleton() {
  return (
    <div className="appear-late max-w-3xl pt-15">
      <div className="flex items-end gap-4 sm:gap-8">
        <Skeleton className="aspect-[2/3] w-32 shrink-0 sm:w-48" />
        <div className="flex flex-1 flex-col gap-3 pb-1">
          <Skeleton className="h-8 w-full rounded-full" />
          <Skeleton className="h-5 w-1/2 rounded-full" />
        </div>
      </div>
      <DetailsSkeleton />
    </div>
  );
}
