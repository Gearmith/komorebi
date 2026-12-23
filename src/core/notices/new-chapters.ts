import { chapterLabel } from "../chapters/name";
import type { Chapter } from "../engines/types";
import { isChapterRead, isReadable, mangaKey } from "../library/library";
import { followedManga } from "../library/series";
import type { LibraryManga, LibraryState } from "../library/types";
import { mangaHref } from "../navigation/routes";

/** Newest chapter of a manga already announced, and when it was looked at. */
export interface SeriesCheck {
  latestId: string;
  checkedAt: number;
}

/** By manga key. */
export type SeriesChecks = Record<string, SeriesCheck>;

export interface News {
  manga: LibraryManga;
  chapter: Chapter;
  /** How many chapters came out since the last check. */
  count: number;
}

/** What the phone shows. */
export interface Notice {
  title: string;
  body: string;
  /** Page of the app it opens. */
  url: string;
  /** A notice replaces the previous one with the same tag. */
  tag: string;
}

/** Older than this, a check says nothing about what is new: notices were off. */
const STALE_CHECK_MS = 7 * 24 * 60 * 60 * 1000;
/** More than these at once become a single notice. */
const MAX_NOTICES = 3;
const JOINED_TAG = "new-chapters";

/** Manga of the library to look at now, the ones waiting longest first. */
export function nextToCheck(state: LibraryState, checks: SeriesChecks, limit: number): LibraryManga[] {
  const checkedAt = (manga: LibraryManga) => checks[mangaKey(manga)]?.checkedAt ?? 0;
  return followedManga(state)
    .filter(isReadable)
    .sort((a, b) => checkedAt(a) - checkedAt(b))
    .slice(0, limit);
}

/** @param chapters Newest first, as the source lists them. */
export function findNews(state: LibraryState, manga: LibraryManga, chapters: Chapter[], known: SeriesCheck | null, now: number): News | null {
  const [chapter] = chapters;
  if (!chapter || !known || now - known.checkedAt > STALE_CHECK_MS) return null;
  // Missing from the list when the source took it down: there is no telling what is new.
  const count = chapters.findIndex(({ id }) => id === known.latestId);
  return count > 0 && !isChapterRead(state, manga, chapter.id) ? { manga, chapter, count } : null;
}

/** Manga whose notice reached nobody: the next run has to find their chapters again. */
export function unannounced(news: News[], missed: Notice[]): Set<string> {
  const tags = new Set(missed.map(({ tag }) => tag));
  return new Set(news.map(({ manga }) => mangaKey(manga)).filter((key) => tags.has(key) || tags.has(JOINED_TAG)));
}

export function buildNotices(news: News[]): Notice[] {
  if (news.length > MAX_NOTICES) {
    const names = news.slice(0, MAX_NOTICES).map(({ manga }) => manga.title);
    return [{ title: `${news.length} mangas con capítulos nuevos`, body: `${names.join(", ")} y ${news.length - MAX_NOTICES} más`, url: "/", tag: JOINED_TAG }];
  }
  return news.map(({ manga, chapter, count }) => ({
    title: manga.title,
    // Without the title of the chapter: it often tells what happens in it.
    body: count === 1 ? `Ya salió el ${chapterLabel(chapter)}` : `${count} capítulos nuevos, hasta el ${chapterLabel(chapter)}`,
    url: mangaHref(manga),
    tag: mangaKey(manga),
  }));
}
