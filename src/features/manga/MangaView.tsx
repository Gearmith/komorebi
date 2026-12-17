"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { ArrowDownUp, ArrowLeft, BookOpen, Check, ExternalLink, Heart, Puzzle } from "lucide-react";
import { Cover } from "@/components/manga/Cover";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge, EmptyState, Notice, Skeleton } from "@/components/ui/Feedback";
import type { Chapter } from "@/core/engines/types";
import { findProgress, isChapterRead, isFavorite, setChapterRead, toggleFavorite } from "@/core/library/library";
import type { InstalledSource, MangaRef } from "@/core/library/types";
import { updateLibrary, useLibrary, useLibraryReady } from "@/features/library/store";
import { apiGet, describeError, sourceUrl, type MangaResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { readerHref } from "@/lib/routes";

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
        title="Source not installed"
        action={
          <Link href="/sources" className={buttonClasses("primary")}>
            Go to sources
          </Link>
        }
      >
        This manga belongs to a source that is no longer installed. Add the source again to keep reading.
      </EmptyState>
    );
  }
  return <MangaDetails key={`${ref.sourceKey}:${ref.mangaId}`} source={source} mangaRef={ref} />;
}

function MangaDetails({ source, mangaRef }: { source: InstalledSource; mangaRef: MangaRef }) {
  const library = useLibrary();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(false);
  const { data, error, isLoading, mutate } = useSWR<MangaResponse>(
    sourceUrl("manga", source, { id: mangaRef.mangaId }),
    apiGet,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  if (isLoading) return <MangaSkeleton />;
  if (error || !data) {
    return (
      <Notice tone="danger" title="Could not load this manga" action={<Button size="sm" onClick={() => mutate()}>Try again</Button>}>
        {describeError(error)}
      </Notice>
    );
  }

  const { manga, chapters, imageReferer } = data;
  const favorite = isFavorite(library, mangaRef);
  const progress = findProgress(library, mangaRef);
  const firstChapter = chapters.at(-1);
  const resumeChapter = chapters.find((chapter) => chapter.id === progress?.chapterId);
  const startChapter = resumeChapter ?? firstChapter;
  const orderedChapters = oldestFirst ? [...chapters].reverse() : chapters;

  const onToggleFavorite = () =>
    updateLibrary((state) =>
      toggleFavorite(state, { ...mangaRef, title: manga.title, coverUrl: manga.coverUrl, imageReferer }, Date.now()),
    );

  return (
    <article>
      <Button
        size="sm"
        variant="ghost"
        icon={<ArrowLeft aria-hidden className="size-4" />}
        // Opened from a link or a new tab there is nothing to go back to.
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        className="mb-4 -ml-3"
      >
        Back
      </Button>
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:gap-8">
        <Cover url={manga.coverUrl} referer={imageReferer} alt={`Cover of ${manga.title}`} priority className="w-36 shrink-0 self-start shadow-soft sm:w-48" />
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-sm text-ink-muted">{source.name}</p>
          <h1 className="font-display text-3xl leading-tight font-medium tracking-tight text-balance sm:text-4xl">{manga.title}</h1>
          {manga.author && <p className="mt-1 text-ink-muted">{manga.author}</p>}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {manga.status && <Badge tone="accent">{manga.status}</Badge>}
            {manga.genres.slice(0, 8).map((genre) => (
              <Badge key={genre}>{genre}</Badge>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {startChapter && (
              <Link href={readerHref(mangaRef, startChapter.id)} className={buttonClasses("primary")}>
                <BookOpen aria-hidden className="size-4" />
                {resumeChapter && progress ? `Continue · ${resumeChapter.name}` : "Start reading"}
              </Link>
            )}
            <Button
              aria-pressed={favorite}
              onClick={onToggleFavorite}
              icon={<Heart aria-hidden className={cn("size-4", favorite && "fill-accent text-accent")} />}
            >
              {favorite ? "In favorites" : "Add to favorites"}
            </Button>
            <a href={manga.url} target="_blank" rel="noreferrer noopener" className={buttonClasses("ghost")}>
              <ExternalLink aria-hidden className="size-4" />
              Open on site
            </a>
          </div>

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
                  {expanded ? "Show less" : "Show more"}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <section aria-labelledby="chapters-heading">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="chapters-heading" className="font-display text-xl font-medium">
            Chapters <span className="text-base font-normal text-ink-muted">({chapters.length})</span>
          </h2>
          {chapters.length > 1 && (
            <Button size="sm" variant="ghost" icon={<ArrowDownUp aria-hidden className="size-4" />} onClick={() => setOldestFirst(!oldestFirst)}>
              {oldestFirst ? "Oldest first" : "Newest first"}
            </Button>
          )}
        </div>

        {chapters.length === 0 ? (
          <Notice>This source lists no readable chapters for this manga in {source.lang}.</Notice>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {orderedChapters.map((chapter) => (
              <ChapterRow
                key={chapter.id}
                chapter={chapter}
                href={readerHref(mangaRef, chapter.id)}
                read={isChapterRead(library, mangaRef, chapter.id)}
                resumeLabel={progress?.chapterId === chapter.id ? `Page ${progress.page + 1} of ${progress.pageCount}` : null}
                onToggleRead={(read) => updateLibrary((state) => setChapterRead(state, mangaRef, chapter.id, read))}
              />
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

interface ChapterRowProps {
  chapter: Chapter;
  href: string;
  read: boolean;
  resumeLabel: string | null;
  onToggleRead: (read: boolean) => void;
}

function ChapterRow({ chapter, href, read, resumeLabel, onToggleRead }: ChapterRowProps) {
  const details = [chapter.date, chapter.scanlator].filter(Boolean).join(" · ");
  return (
    <li className="flex items-stretch">
      <Link href={href} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center px-4 py-2 transition-colors duration-200 hover:bg-surface-muted">
        <span className={cn("truncate font-medium", read && "text-ink-muted")}>{chapter.name}</span>
        <span className="flex flex-wrap gap-x-2 text-sm text-ink-muted">
          {resumeLabel && <span className="font-medium text-accent-strong">{resumeLabel}</span>}
          {details && <span className="truncate">{details}</span>}
        </span>
      </Link>
      <button
        type="button"
        aria-pressed={read}
        aria-label={`Mark ${chapter.name} as read`}
        title={read ? "Mark as unread" : "Mark as read"}
        onClick={() => onToggleRead(!read)}
        className="flex w-14 shrink-0 cursor-pointer items-center justify-center transition-colors duration-200 hover:bg-surface-muted"
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full border transition-colors duration-200",
            read ? "border-positive bg-positive-soft text-positive" : "border-control-line text-transparent",
          )}
        >
          <Check aria-hidden className="size-3.5" />
        </span>
      </button>
    </li>
  );
}

function MangaSkeleton() {
  return (
    <div role="status" aria-label="Loading manga">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:gap-8">
        <Skeleton className="aspect-[2/3] w-36 sm:w-48" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-9 w-3/4 rounded-full" />
          <Skeleton className="h-5 w-1/3 rounded-full" />
          <Skeleton className="h-11 w-44 rounded-full" />
          <Skeleton className="h-20 w-full max-w-prose" />
        </div>
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
