"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ExternalLink, SearchX } from "lucide-react";
import { Cover, CoverGlow } from "@/components/manga/Cover";
import { FavoriteButton } from "@/components/manga/FavoriteButton";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { BackLink } from "@/components/shell/BackLink";
import { ClockStrip } from "@/components/shell/ClockStrip";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, Notice, Skeleton } from "@/components/ui/Feedback";
import { isBrowsingPage } from "@/core/navigation/trail";
import { chapterLabel } from "@/core/chapters/name";
import { countRead, findProgress, isFavorite, isReadable, mangaKey, removeManga, toggleFavorite } from "@/core/library/library";
import { followedManga } from "@/core/library/series";
import type { MangaRef } from "@/core/library/types";
import { SOURCE } from "@/core/source/source";
import { updateLibrary, useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { loadPages, useSavedChapters } from "@/lib/saved-chapters";
import { recordSeries } from "@/lib/series-store";
import { preloadApi, useStoredApi } from "@/lib/stored-responses";
import { leaveManga, openedManga } from "@/lib/view-motion";
import { ChapterList } from "./ChapterList";

const NOTICEABLE_WAIT_MS = 250;

export function MangaView() {
  const params = useSearchParams();
  const ready = useLibraryReady();
  const ref: MangaRef = { sourceKey: params.get("s") ?? "", mangaId: params.get("m") ?? "" };

  if (!ready) return <MangaSkeleton />;
  if (!ref.mangaId || !isReadable(ref)) {
    return (
      <MangaFrame>
        <UnreadableManga mangaRef={ref} />
      </MangaFrame>
    );
  }
  return <MangaDetails key={ref.mangaId} mangaRef={ref} />;
}

/** A manga saved from a site the app no longer reads: find it again, or let it go. */
function UnreadableManga({ mangaRef }: { mangaRef: MangaRef }) {
  const library = useLibrary();
  const router = useRouter();
  const entry = followedManga(library).find((manga) => mangaKey(manga) === mangaKey(mangaRef));
  const remove = () => {
    updateLibrary((state) => removeManga(state, mangaRef));
    router.replace("/library");
  };
  return (
    <EmptyState
      icon={<SearchX className="size-10" strokeWidth={1.6} />}
      title={entry ? entry.title : "Manga no disponible"}
      action={
        <div className="flex flex-col items-center gap-2">
          <Link href={entry ? `/discover?${new URLSearchParams({ q: entry.title })}` : "/discover"} className={buttonClasses("primary")}>
            Buscar en {SOURCE.name}
          </Link>
          {entry && (
            <Button variant="danger" onClick={remove}>
              Quitar de la biblioteca
            </Button>
          )}
        </div>
      }
    >
      Es de un sitio que Komorebi ya no lee. {entry && "Al quitarlo se olvida también lo que leíste."}
    </EmptyState>
  );
}

function MangaDetails({ mangaRef }: { mangaRef: MangaRef }) {
  const library = useLibrary();
  const [expanded, setExpanded] = useState(false);
  const { data, error, retry } = useStoredApi<MangaResponse>(sourceUrl("manga", { id: mangaRef.mangaId }));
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
  const startPagesUrl = data && startChapterId ? sourceUrl("pages", { chapter: startChapterId }) : null;
  useEffect(() => {
    if (startPagesUrl) preloadApi(startPagesUrl, loadPages);
  }, [startPagesUrl]);

  // Hoy and Biblioteca show how many chapters there are.
  useEffect(() => {
    if (data) recordSeries({ sourceKey: mangaRef.sourceKey, mangaId: mangaRef.mangaId }, data.chapters);
  }, [data, mangaRef.sourceKey, mangaRef.mangaId]);

  const title = data?.manga.title ?? known?.title;
  // The cover stays the one it opened with, so it never changes under the reader's eyes.
  const coverUrl = known?.coverUrl || data?.manga.coverUrl || "";
  const imageReferer = known?.coverUrl ? known.imageReferer : (data?.imageReferer ?? "");

  if (!title) {
    if (!error) return <MangaSkeleton />;
    return (
      <MangaFrame>
        <LoadError error={error} retry={retry} />
      </MangaFrame>
    );
  }

  const manga = data?.manga;
  const chapters = data?.chapters ?? [];
  const resumeChapter = chapters.find((chapter) => chapter.id === progress?.chapterId);
  const startChapter = resumeChapter ?? chapters.at(-1);
  const read = Math.min(countRead(library, mangaRef), chapters.length);

  const onToggleFavorite = () => {
    if (!data) return;
    updateLibrary((state) =>
      toggleFavorite(state, { ...mangaRef, title: data.manga.title, coverUrl: data.manga.coverUrl, imageReferer: data.imageReferer }, Date.now()),
    );
  };

  return (
    <MangaFrame coverUrl={coverUrl} imageReferer={imageReferer}>
      <header className="flex flex-col items-center px-6 text-center">
        <Cover data-manga-cover="" url={coverUrl} referer={imageReferer} alt={`Portada de ${title}`} priority className="w-33" />
        <h1 className="mt-3.5 font-display text-[1.75rem] leading-8.5 font-semibold text-balance break-words">{title}</h1>
        <p className="mt-0.75 min-h-5 text-[0.9375rem] leading-5 tabular-nums opacity-90">
          {data && [manga?.author, chapters.length > 0 && `${read} de ${chapters.length} leídos`].filter(Boolean).join(", ")}
        </p>
      </header>

      {error ? <LoadError error={error} retry={retry} /> : null}
      {!manga && !error && <DetailsSkeleton />}
      {manga && (
        <div className={entrance}>
          <div className="mx-5 mt-4 flex gap-2.5">
            {startChapter && (
              <ReaderLink manga={mangaRef} chapterId={startChapter.id} className={cn(buttonClasses("primary", "lg"), "min-w-0 flex-1")}>
                <span className="truncate">{resumeChapter ? `Continuar ${chapterLabel(resumeChapter)}` : "Empezar a leer"}</span>
              </ReaderLink>
            )}
            <FavoriteButton favorite={favorite} onToggle={onToggleFavorite} />
          </div>

          {(manga.description || manga.genres.length > 0) && (
            <div className="mx-5 mt-4 text-[0.9375rem] leading-5">
              {manga.description && <p className={cn("whitespace-pre-line opacity-90", !expanded && "line-clamp-2")}>{manga.description}</p>}
              {expanded && (
                <>
                  <p className="mt-3 text-ink-muted">{[...manga.genres.slice(0, 8), manga.status].filter(Boolean).join(", ")}</p>
                  <a href={manga.url} target="_blank" rel="noreferrer noopener" className="mt-1 flex min-h-11 items-center gap-2 font-semibold">
                    <ExternalLink aria-hidden className="size-4.5" />
                    Abrir en {SOURCE.name}
                  </a>
                </>
              )}
              <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="min-h-11 cursor-pointer font-semibold text-amber">
                {expanded ? "Ver menos" : "Ver más"}
              </button>
            </div>
          )}

          {chapters.length === 0 ? (
            <Notice className="mx-5 mt-4">{SOURCE.name} todavía no tiene capítulos de este manga.</Notice>
          ) : (
            <ChapterList
              chapters={chapters}
              sourceKey={mangaRef.sourceKey}
              mangaId={mangaRef.mangaId}
              readChapters={library.readChapters[mangaKey(mangaRef)] ?? []}
              savedChapters={saved.filter((chapter) => chapter.mangaKey === mangaKey(mangaRef)).map((chapter) => chapter.chapterId)}
              resume={progress}
              hideUnreadTitles={library.settings.hideUnreadTitles}
            />
          )}
        </div>
      )}
    </MangaFrame>
  );
}

/** The page of a manga: always dark, tinted by its cover. */
function MangaFrame({ coverUrl = "", imageReferer = "", children }: { coverUrl?: string; imageReferer?: string; children: ReactNode }) {
  const backdrop = (
    <>
      <CoverGlow url={coverUrl} referer={imageReferer} />
      <div className="absolute inset-0 bg-[rgb(12_14_22/0.5)] [html[data-theme=dark]_&]:bg-[rgb(12_14_22/0.68)]" />
    </>
  );
  return (
    <article data-theme="dark" className="relative isolate min-h-dvh bg-night pt-[calc(var(--top)+3.3125rem)] pb-[calc(var(--bottom)+1rem)]">
      <ClockStrip />
      <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-night">
        {backdrop}
      </div>
      <div className="mx-auto max-w-2xl">{children}</div>
      {/* The same backdrop over the top, so the page fades out before it reaches the clock. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden bg-night mask-[linear-gradient(#000_calc(var(--top)-3px),transparent_calc(var(--top)+25px))]"
      >
        {backdrop}
        <div className="absolute inset-x-0 top-0 h-[calc(var(--top)+3px)] bg-linear-to-b from-night to-transparent" />
      </div>
      <BackLink
        href="/"
        leave={leaveManga}
        accepts={isBrowsingPage}
        aria-label="Volver"
        className="glass-dark pressable fixed top-[calc(var(--top)+0.5rem)] left-4 z-20 flex size-11 items-center justify-center rounded-full"
      >
        <ChevronLeft aria-hidden className="size-6" />
      </BackLink>
    </article>
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Notice tone="danger" title="No se pudo cargar este manga" className="mx-5 mt-4" action={<Button size="sm" onClick={retry}>Reintentar</Button>}>
      {describeError(error)}
    </Notice>
  );
}

function DetailsSkeleton() {
  return (
    <div role="status" aria-label="Cargando manga" className="appear-late mt-4 flex flex-col gap-4.5">
      <Skeleton className="mx-5 h-12.5 rounded-full" />
      <Skeleton className="mx-3 h-96 rounded-[1.875rem]" />
    </div>
  );
}

function MangaSkeleton() {
  return (
    <MangaFrame>
      <div className="appear-late flex flex-col items-center">
        <Skeleton className="aspect-[2/3] w-33 rounded-[0.625rem]" />
        <Skeleton className="mt-4 h-7 w-48 rounded-full" />
      </div>
      <DetailsSkeleton />
    </MangaFrame>
  );
}
