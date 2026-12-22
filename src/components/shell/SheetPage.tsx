"use client";

import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { CoverGlow } from "@/components/manga/Cover";
import { followedManga } from "@/core/library/series";
import { useLibrary } from "@/features/library/store";
import { BackLink } from "./BackLink";
import { ClockStrip } from "./ClockStrip";

interface SheetPageProps {
  title: string;
  /** Parent page, for screens that are not a section of the bar. */
  back?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const stay = (navigate: () => void) => navigate();

/**
 * A page on a sheet with round corners. The strip above it, colored by the
 * last manga read, keeps the clock readable: iOS always writes it in white.
 */
export function SheetPage({ title, back, actions, children }: SheetPageProps) {
  const [latest] = followedManga(useLibrary());
  return (
    <div className="min-h-dvh bg-sheet pt-[calc(var(--top)+3px)]">
      <ClockStrip />
      <div aria-hidden className="sheet-top pointer-events-none fixed inset-x-0 top-0 z-20 overflow-hidden bg-night">
        {latest && <CoverGlow url={latest.coverUrl} referer={latest.imageReferer} />}
        <div className="absolute inset-0 bg-[rgb(12_14_22/0.56)]" />
        <div className="absolute inset-x-0 top-0 h-[calc(var(--top)+3px)] bg-linear-to-b from-night to-transparent" />
      </div>
      <div className="mx-auto max-w-2xl px-5 pt-4 pb-[calc(var(--bottom)+6rem)]">
        <header className="flex min-h-11 items-center gap-3">
          {back && (
            <BackLink href={back} leave={stay} aria-label="Volver" className="pressable flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-muted">
              <ChevronLeft aria-hidden className="size-6" />
            </BackLink>
          )}
          <h1 className="min-w-0 flex-1 font-display text-[2.125rem] leading-[2.5625rem] font-bold tracking-[-0.015em]">{title}</h1>
          {actions}
        </header>
        {children}
      </div>
    </div>
  );
}
