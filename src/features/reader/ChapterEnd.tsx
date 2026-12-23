"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { ChapterTitle } from "@/components/manga/ChapterTitle";
import { Cover } from "@/components/manga/Cover";
import { BackLink } from "@/components/shell/BackLink";
import { buttonClasses } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { chapterLabel, formatChapterDate, keepLastWordsTogether, splitChapterName } from "@/core/chapters/name";
import type { Chapter } from "@/core/engines/types";
import type { LibraryManga, MangaRef } from "@/core/library/types";
import { cn } from "@/lib/cn";
import { mangaHref, readerHref } from "@/core/navigation/routes";
import { leaveReader } from "@/lib/view-motion";

/** How far past the end the finger pulls to go on to the next chapter. */
const PULL_PX = 110;

interface ChapterEndProps {
  manga: LibraryManga | null;
  mangaRef: MangaRef;
  chapterName: string;
  /** Place of the chapter in the series, from 1; `null` while the list is not known. */
  position: number | null;
  total: number;
  next: Chapter | null;
  nextTitleHidden: boolean;
}

/** What comes after the last page: how far the series is read, and the way to the next chapter. */
export function ChapterEnd({ manga, mangaRef, chapterName, position, total, next, nextTitleHidden }: ChapterEndProps) {
  const { label, title } = splitChapterName(chapterName);
  const [now] = useState(() => Date.now());
  const nextName = next && chapterLabel(next);
  return (
    <section aria-label="Fin del capítulo" onClick={(event) => event.stopPropagation()} className="pb-[calc(var(--bottom)+3rem)]">
      <div className="flex flex-col items-center px-7 pt-8.5 text-center">
        <span aria-hidden className="flex size-13 items-center justify-center rounded-full bg-accent text-on-accent">
          <Check className="size-7" strokeWidth={2.6} />
        </span>
        <h2 className="mt-3.5 font-display text-[1.625rem] leading-7.75 font-bold tracking-[-0.012em]">
          {next || position === null ? `Fin del ${label.charAt(0).toLowerCase()}${label.slice(1)}` : "Estás al día"}
        </h2>
        {title && <p className="mt-1 text-[0.9375rem] leading-5.25 text-ink-muted">{keepLastWordsTogether(title)}</p>}
        {position !== null && (
          <div className="mt-4.5 w-full">
            <ProgressBar value={position / total} />
            <p className="mt-1.5 text-[0.8125rem] leading-4.5 text-ink-muted tabular-nums">
              {position} de {total} capítulos
            </p>
          </div>
        )}
      </div>

      {next ? (
        <>
          <div className="mx-5 mt-6 rounded-[1.625rem] bg-surface p-4">
            <div className="flex items-center gap-3.5">
              {manga && <Cover url={manga.coverUrl} referer={manga.imageReferer} className="w-16 [--cover-radius:0.4375rem]" />}
              <div className="min-w-0 flex-1">
                <p className="text-[0.8125rem] leading-4.5 text-ink-muted">Sigue en {manga?.title ?? "la serie"}</p>
                <p className="mt-0.5 line-clamp-3 text-[1.0625rem] leading-5.5 font-semibold">
                  <ChapterTitle name={next.name} hidden={nextTitleHidden} />
                </p>
                <p className="mt-0.5 text-[0.8125rem] leading-4.5 text-ink-muted">{formatChapterDate(next.date, now)}</p>
              </div>
            </div>
            <Link href={readerHref(mangaRef, next.id)} replace data-next-chapter="" className={cn(buttonClasses("primary", "lg"), "mt-4 w-full")}>
              <span className="truncate">Leer {nextName}</span>
            </Link>
          </div>
          <PullToNext href={readerHref(mangaRef, next.id)} label={`Sigue bajando para pasar al ${next.number ?? "siguiente"}`} />
        </>
      ) : (
        <div className="mx-5 mt-6">
          <BackLink href="/" leave={leaveReader} className={cn(buttonClasses("primary", "lg"), "w-full")}>
            Volver a Hoy
          </BackLink>
        </div>
      )}
      <div className="mt-2.5 flex justify-center">
        <BackLink href={mangaHref(mangaRef)} leave={leaveReader} className={buttonClasses("ghost")}>
          Ver todos los capítulos
        </BackLink>
      </div>
    </section>
  );
}

/** Pulling past the end fills a ring; letting go with it full opens the next chapter. */
function PullToNext({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  const ring = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const leaving = new AbortController();
    const options = { passive: true, signal: leaving.signal };
    /** Where the finger was when the page reached its end. */
    let from: number | null = null;
    let pulled = 0;

    const show = (value: number) => {
      pulled = value;
      ring.current?.style.setProperty("stroke-dashoffset", String(100 - Math.min(1, value) * 100));
    };
    const atEnd = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    window.addEventListener(
      "touchmove",
      (event) => {
        const { clientY } = event.touches[0];
        if (!atEnd()) from = null;
        else from ??= clientY;
        show(from === null ? 0 : Math.max(0, from - clientY) / PULL_PX);
      },
      options,
    );
    window.addEventListener(
      "touchend",
      () => {
        const complete = pulled >= 1;
        from = null;
        show(0);
        if (complete) router.replace(href);
      },
      options,
    );
    window.addEventListener(
      "touchcancel",
      () => {
        from = null;
        show(0);
      },
      options,
    );
    return () => leaving.abort();
  }, [href, router]);

  return (
    // Only fingers can pull; with a mouse or a keyboard there is the button.
    <div aria-hidden className="mt-5 hidden flex-col items-center gap-1.5 text-ink-muted pointer-coarse:flex">
      <svg viewBox="0 0 40 40" fill="none" strokeWidth={3} className="size-10">
        <circle cx="20" cy="20" r="17" className="stroke-track" />
        <circle ref={ring} cx="20" cy="20" r="17" pathLength={100} strokeDasharray="100 100" strokeDashoffset={100} transform="rotate(-90 20 20)" className="stroke-accent" />
        <path d="M14 17.5l6 6 6-6" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="stroke-ink" />
      </svg>
      <p className="text-[0.9375rem] leading-5">{label}</p>
    </div>
  );
}
