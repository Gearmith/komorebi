import type { MangaRef } from "@/core/library/types";

export function mangaHref(ref: MangaRef): string {
  return `/manga?${new URLSearchParams({ s: ref.sourceKey, m: ref.mangaId })}`;
}

export function readerHref(ref: MangaRef, chapterId: string): string {
  return `/read?${new URLSearchParams({ s: ref.sourceKey, m: ref.mangaId, c: chapterId })}`;
}
