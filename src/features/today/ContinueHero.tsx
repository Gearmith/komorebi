import { List } from "lucide-react";
import { CoverGlow } from "@/components/manga/Cover";
import { ChapterTitle } from "@/components/manga/ChapterTitle";
import { MangaLink } from "@/components/manga/MangaLink";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { buttonClasses } from "@/components/ui/Button";
import { GlassOverImage } from "@/components/ui/GlassOverImage";
import { PlayIcon } from "@/components/ui/Icons";
import type { Progress } from "@/core/library/types";
import { fullCoverUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

/** The manga read last: its cover across the screen, and a pane of glass that returns to the page. */
export function ContinueHero({ entry }: { entry: Progress }) {
  return (
    <section aria-label="Seguir leyendo" data-theme="dark" className="relative overflow-hidden bg-night pt-[calc(var(--top)+3.3125rem)]">
      <CoverGlow url={entry.coverUrl} referer={entry.imageReferer} />
      <div aria-hidden className="absolute inset-0 bg-[rgb(12_14_22/0.5)]" />
      <div className="relative">
        <GlassOverImage
          // The full cover: at this size the one made for lists looks soft.
          src={fullCoverUrl(entry.coverUrl, entry.imageReferer)}
          className="mx-auto h-[calc(min(100vw,27rem)*1.5-3.875rem)] w-full max-w-108"
          imageClassName="aspect-[2/3]"
          paneClassName="inset-x-3 bottom-3.5 h-45.5 rounded-[1.875rem] px-4.5 py-4 shadow-[0_14px_34px_rgb(0_0_0/0.3)]"
        >
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-[1.625rem] leading-7.75 font-semibold">{entry.title}</h2>
                <p className="mt-0.75 line-clamp-2 text-[0.9375rem] leading-5">
                  <ChapterTitle name={entry.chapterName} />
                </p>
                <p className="mt-px text-[0.8125rem] leading-4.5 opacity-85 tabular-nums">
                  Página {entry.page + 1} de {entry.pageCount}
                </p>
              </div>
              <MangaLink manga={entry} aria-label={`Ver la serie ${entry.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/16 shadow-[inset_1px_1px_0_rgb(255_255_255/0.45),inset_-1px_-1px_0_rgb(255_255_255/0.18)]">
                <List aria-hidden className="size-5.5" />
              </MangaLink>
            </div>
            <ReaderLink manga={entry} chapterId={entry.chapterId} className={cn(buttonClasses("primary", "lg"), "w-full")}>
              <PlayIcon className="h-4 w-3.5" />
              Continuar
            </ReaderLink>
          </div>
        </GlassOverImage>
        {/* Softens the top edge of the cover. A mask would make it flash on iOS; see `clock-veil`. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-5.5 bg-linear-to-b from-night/50 to-transparent" />
      </div>
    </section>
  );
}
