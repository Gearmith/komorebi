import { parseChapterDate } from "../chapters/name";
import type { Chapter } from "../engines/types";
import { countRead, findProgress, isChapterRead, mangaKey } from "./library";
import type { Favorite, LibraryManga, LibraryState, Progress } from "./types";

/** What the app remembers about the chapters of a manga between visits. */
export interface SeriesDigest {
  /** How many chapters the source lists. */
  total: number;
  latest: Pick<Chapter, "id" | "name" | "number" | "date">;
  /** When a chapter newer than the one known was seen; `null` if that has not happened. */
  changedAt: number | null;
  checkedAt: number;
}

/** By manga key. */
export type SeriesDigests = Record<string, SeriesDigest>;

/** After this long a chapter is not news. */
const NEWS_MS = 30 * 24 * 60 * 60 * 1000;

/** @param chapters Newest first, as the sources list them. */
export function digestSeries(chapters: Chapter[], previous: SeriesDigest | null, now: number): SeriesDigest | null {
  const [newest] = chapters;
  if (!newest) return null;
  const changed = previous !== null && previous.latest.id !== newest.id;
  return {
    total: chapters.length,
    latest: { id: newest.id, name: newest.name, number: newest.number, date: newest.date },
    changedAt: changed ? now : (previous?.changedAt ?? null),
    checkedAt: now,
  };
}

/** Every manga in the library once: the ones being read, the last first, then the other favorites. */
export function followedManga(state: LibraryState): LibraryManga[] {
  const seen = new Set<string>();
  return [...state.progress, ...state.favorites].filter((manga) => {
    const key = mangaKey(manga);
    return !seen.has(key) && seen.add(key);
  });
}

export interface NewChapter {
  manga: LibraryManga;
  chapter: SeriesDigest["latest"];
}

/** Chapters that came out lately in the followed manga and wait to be read, the newest first. */
export function newChapters(state: LibraryState, series: SeriesDigests, now: number): NewChapter[] {
  return followedManga(state)
    .flatMap((manga) => {
      const digest = series[mangaKey(manga)];
      if (!digest) return [];
      const { latest, changedAt } = digest;
      const seenAt = Math.max(changedAt ?? 0, parseChapterDate(latest.date) ?? 0);
      const started = isChapterRead(state, manga, latest.id) || findProgress(state, manga)?.chapterId === latest.id;
      return started || now - seenAt > NEWS_MS ? [] : [{ manga, chapter: latest, seenAt }];
    })
    .sort((a, b) => b.seenAt - a.seenAt)
    .map(({ manga, chapter }) => ({ manga, chapter }));
}

/** What is being read besides the last manga, leaving out those with nothing left to read. */
export function alsoReading(state: LibraryState, series: SeriesDigests): Progress[] {
  return state.progress.slice(1).filter((entry) => {
    const finished = entry.page >= entry.pageCount - 1;
    return !finished || series[mangaKey(entry)]?.latest.id !== entry.chapterId;
  });
}

/** Favorites with nothing read yet, the last added first. */
export function notStarted(state: LibraryState): Favorite[] {
  return state.favorites.filter((manga) => !findProgress(state, manga) && countRead(state, manga) === 0);
}

function isDigest(value: unknown): value is SeriesDigest {
  if (typeof value !== "object" || value === null) return false;
  const { total, latest, checkedAt } = value as Partial<SeriesDigest>;
  return typeof total === "number" && typeof checkedAt === "number" && typeof latest?.id === "string" && typeof latest.name === "string" && typeof latest.date === "string";
}

/** Reads what was stored, leaving out anything malformed. */
export function parseSeries(data: unknown): SeriesDigests {
  if (typeof data !== "object" || data === null) return {};
  return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, SeriesDigest] => isDigest(entry[1])));
}
