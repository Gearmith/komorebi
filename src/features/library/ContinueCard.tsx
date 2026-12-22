import { Play } from "lucide-react";
import { ReaderLink } from "@/components/manga/ReaderLink";
import { GlassOverImage } from "@/components/ui/GlassOverImage";
import type { Progress } from "@/core/library/types";
import { imageProxyUrl } from "@/lib/api";

/** The manga read last: its cover, and a pane of glass that returns to the page. */
export function ContinueCard({ entry }: { entry: Progress }) {
  const page = entry.page + 1;
  const read = entry.pageCount > 0 ? page / entry.pageCount : 0;
  return (
    <ReaderLink manga={entry} chapterId={entry.chapterId} className="pressable block max-w-2xl rounded-4xl shadow-soft">
      <GlassOverImage
        // The full cover: at this size the one made for the grid looks soft.
        src={imageProxyUrl(entry.coverUrl, entry.imageReferer)}
        className="aspect-[10/9] rounded-4xl bg-reader-bg sm:aspect-[2/1]"
        paneClassName="inset-x-2.5 bottom-2.5 rounded-[1.375rem] px-4 py-3.5"
      >
        <div className="flex items-center gap-3 text-reader-ink">
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-xl font-medium">{entry.title}</h3>
            <p className="truncate text-sm">{entry.chapterName}</p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-reader-ink text-reader-bg">
            <Play aria-hidden className="ml-0.5 size-5 fill-current" />
            <span className="sr-only">Continuar</span>
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-3 text-reader-ink">
          <div aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
            <div className="animate-fill h-full origin-left rounded-full bg-reader-ink" style={{ width: `${read * 100}%` }} />
          </div>
          <p className="text-sm tabular-nums">
            Página {page} de {entry.pageCount}
          </p>
        </div>
      </GlassOverImage>
    </ReaderLink>
  );
}
