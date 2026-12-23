"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { BackLink } from "@/components/shell/BackLink";
import type { Chapter } from "@/core/engines/types";
import { updateSettings } from "@/core/library/library";
import type { MangaRef } from "@/core/library/types";
import { isBrowsingPage } from "@/core/navigation/trail";
import { updateLibrary, useLibrary } from "@/features/library/store";
import { cn } from "@/lib/cn";
import { mangaHref, readerHref } from "@/core/navigation/routes";
import { leaveReader } from "@/lib/view-motion";
import { PAPER_OPTIONS, paperAttributes, shownPaper } from "./paper";

interface ReaderControlsProps {
  visible: boolean;
  mangaRef: MangaRef;
  mangaTitle: string;
  chapterName: string;
  /** Page in view, from 0. */
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  previous: Chapter | null;
  next: Chapter | null;
}

const ROUND = "glass-strong pressable flex size-11 shrink-0 items-center justify-center rounded-full";

/** Glass controls over the pages. They leave while reading and return with a tap. */
export function ReaderControls({ visible, mangaRef, mangaTitle, chapterName, page, pageCount, onPage, previous, next }: ReaderControlsProps) {
  const series = mangaHref(mangaRef);
  const paper = shownPaper(useLibrary().settings.paper);
  const motion = (hidden: string) =>
    cn(
      "fixed z-20",
      visible
        ? "[transition:transform_320ms_var(--ease-arrive),opacity_200ms_linear]"
        : cn("opacity-0 [transition:transform_260ms_var(--ease-leave),opacity_180ms_linear]", hidden),
    );
  return (
    <>
      <header inert={!visible} className={cn(motion("-translate-y-8"), "inset-x-4 top-[calc(var(--top)+0.5rem)] mx-auto flex max-w-2xl items-center gap-2")}>
        {/* Returns to where the chapter was opened from: Hoy, Biblioteca or the series. */}
        <BackLink href={series} leave={leaveReader} accepts={(previousPage) => previousPage === series || isBrowsingPage(previousPage)} aria-label="Volver" className={ROUND}>
          <ChevronLeft aria-hidden className="size-6" />
        </BackLink>
        <h1 className="glass-strong flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-[1.375rem] px-4 py-1 text-center text-sm leading-4.25 font-semibold">
          <span className="sr-only">{mangaTitle}, </span>
          <span className="line-clamp-2">{chapterName}</span>
        </h1>
        <BackLink href={series} leave={leaveReader} aria-label="Ver todos los capítulos" className={ROUND}>
          <List aria-hidden className="size-5.5" />
        </BackLink>
      </header>

      <footer inert={!visible} className={cn(motion("translate-y-10"), "glass-strong inset-x-4 bottom-(--bottom) mx-auto max-w-2xl rounded-[1.875rem] px-4.5 pt-3 pb-3.5")}>
        <div className="flex items-baseline justify-between text-[0.8125rem] leading-4.5 tabular-nums">
          <span aria-hidden data-page="" className="text-[0.9375rem] font-semibold">
            Página {page + 1}
          </span>
          <span aria-hidden className="text-ink-muted">
            {pageCount}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={pageCount}
          value={page + 1}
          aria-label="Página"
          aria-valuetext={`Página ${page + 1} de ${pageCount}`}
          onChange={(event) => onPage(Number(event.target.value) - 1)}
          className="page-slider block w-full cursor-pointer"
          style={{ "--fill": `${pageCount > 1 ? (page / (pageCount - 1)) * 100 : 100}%` } as React.CSSProperties}
        />
        <div className="flex items-center justify-between gap-2">
          <ChapterLink chapter={previous} mangaRef={mangaRef} label="Capítulo anterior">
            <ChevronLeft aria-hidden className="size-4.5" />
            {previous?.number}
          </ChapterLink>
          <div role="group" aria-label="Papel" className="flex">
            {PAPER_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={paper === value}
                onClick={() => updateLibrary((state) => updateSettings(state, { paper: value }))}
                className="flex size-11 cursor-pointer items-center justify-center"
              >
                <span className={cn("rounded-full p-0.75", paper === value && "shadow-[0_0_0_2.5px_var(--accent)]")}>
                  <span {...paperAttributes(value)} className="block size-6 rounded-full bg-paper shadow-[inset_0_0_0_1px_rgb(128_128_140/0.6)]" />
                </span>
              </button>
            ))}
          </div>
          <ChapterLink chapter={next} mangaRef={mangaRef} label="Capítulo siguiente">
            {next?.number}
            <ChevronRight aria-hidden className="size-4.5" />
          </ChapterLink>
        </div>
      </footer>
    </>
  );
}

function ChapterLink({ chapter, mangaRef, label, children }: { chapter: Chapter | null; mangaRef: MangaRef; label: string; children: ReactNode }) {
  const classes = "flex h-11 min-w-18 items-center justify-center gap-1 rounded-full bg-ink/8 px-3 text-[0.9375rem] font-semibold tabular-nums";
  if (!chapter) {
    return (
      <span role="link" aria-disabled aria-label={label} className={cn(classes, "opacity-35")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={readerHref(mangaRef, chapter.id)} replace aria-label={`${label}: ${chapter.name}`} className={cn(classes, "pressable")}>
      {children}
    </Link>
  );
}
