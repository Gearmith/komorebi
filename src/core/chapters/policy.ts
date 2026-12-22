/*
 * Which chapters stay on the device. Each manga keeps only the chapter being
 * read and the next few, and all of them share one size limit, so saved
 * chapters never fill the phone.
 */

export const SAVED_CHAPTERS_LIMIT_BYTES = 300 * 1024 * 1024;

export interface SavedChapter {
  mangaKey: string;
  chapterId: string;
  /** Request that lists the pages; it identifies the chapter. */
  pagesUrl: string;
  /** Page images, as the reader requests them. */
  images: string[];
  bytes: number;
  savedAt: number;
}

/**
 * Ids of the chapters a manga should have saved, in reading order: the current
 * one and the next `ahead`. `chapters` comes newest first, as sources list them.
 */
export function chaptersToKeep(chapters: readonly { id: string }[], currentId: string, ahead: number): string[] {
  const current = chapters.findIndex((chapter) => chapter.id === currentId);
  if (ahead <= 0 || current < 0) return [];
  return chapters
    .slice(Math.max(current - ahead, 0), current + 1)
    .map((chapter) => chapter.id)
    .reverse();
}

/**
 * Decides what to remove before keeping `incoming`. Chapters of the same manga
 * outside `keep` always go; then the oldest ones of other manga, until
 * everything fits. When it still does not fit, nothing is removed.
 */
export function makeRoom(
  saved: readonly SavedChapter[],
  incoming: SavedChapter,
  keep: readonly string[],
  limitBytes: number,
): { fits: boolean; drop: SavedChapter[] } {
  const isSameManga = (chapter: SavedChapter) => chapter.mangaKey === incoming.mangaKey;
  const drop = saved.filter(
    (chapter) => isSameManga(chapter) && (chapter.chapterId === incoming.chapterId || !keep.includes(chapter.chapterId)),
  );
  let total = incoming.bytes + saved.reduce((sum, chapter) => sum + (drop.includes(chapter) ? 0 : chapter.bytes), 0);
  const others = saved.filter((chapter) => !isSameManga(chapter)).sort((a, b) => a.savedAt - b.savedAt);
  for (const chapter of others) {
    if (total <= limitBytes) break;
    drop.push(chapter);
    total -= chapter.bytes;
  }
  return total <= limitBytes ? { fits: true, drop } : { fits: false, drop: [] };
}
