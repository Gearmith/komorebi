import { Play } from "lucide-react";
import { Cover, CoverGlow } from "@/components/manga/Cover";
import { ReaderLink } from "@/components/manga/ReaderLink";
import type { Progress } from "@/core/library/types";

/** The manga read last, lit by its own cover. One tap returns to the page. */
export function ContinueCard({ entry }: { entry: Progress }) {
  const page = entry.page + 1;
  const read = entry.pageCount > 0 ? page / entry.pageCount : 0;
  return (
    <ReaderLink
      manga={entry}
      chapterId={entry.chapterId}
      className="pressable relative isolate flex max-w-2xl gap-4 overflow-hidden rounded-3xl bg-reader-bg p-4 text-reader-ink shadow-soft sm:gap-6 sm:p-6"
    >
      <CoverGlow url={entry.coverUrl} referer={entry.imageReferer} className="-z-20" />
      {/* Dark enough for the text to read over any cover, white ones included. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-reader-bg/75" />
      <Cover url={entry.coverUrl} referer={entry.imageReferer} priority className="w-28 shrink-0 shadow-soft sm:w-36" />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 font-display text-2xl leading-tight font-medium text-balance">{entry.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm">{entry.chapterName}</p>
        <div className="mt-auto pt-3">
          <p className="mb-1.5 text-sm tabular-nums">
            Página {page} de {entry.pageCount}
          </p>
          <div aria-hidden className="h-1 overflow-hidden rounded-full bg-white/25">
            <div className="animate-fill h-full origin-left rounded-full bg-reader-ink" style={{ width: `${read * 100}%` }} />
          </div>
          <span className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-reader-ink px-5 text-[0.95rem] font-medium text-reader-bg">
            <Play aria-hidden className="size-4 fill-current" />
            Continuar
          </span>
        </div>
      </div>
    </ReaderLink>
  );
}
