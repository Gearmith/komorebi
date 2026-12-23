import { SOURCE } from "../source/source";
import { CHAPTERS_AHEAD_OPTIONS, PAPERS } from "./types";
import type {
  ChaptersAhead,
  Favorite,
  LibraryManga,
  LibraryState,
  MangaRef,
  Progress,
  Settings,
  ThemePreference,
} from "./types";

/*
 * The reader's library as pure functions over an immutable state: every
 * function returns a new state and never touches storage. Persistence lives
 * behind the store that calls these.
 */

const THEMES: ThemePreference[] = ["system", "light", "dark"];
const DEFAULT_CHAPTERS_AHEAD: ChaptersAhead = 3;

export function emptyLibrary(): LibraryState {
  return {
    version: 1,
    favorites: [],
    progress: [],
    readChapters: {},
    settings: { theme: "system", chaptersAhead: DEFAULT_CHAPTERS_AHEAD, hideUnreadTitles: true, paper: "auto" },
  };
}

/** Key that identifies a manga across sources. */
export function mangaKey(ref: MangaRef): string {
  return `${ref.sourceKey}::${ref.mangaId}`;
}

/** Whether the app can still read this manga. */
export function isReadable(ref: MangaRef): boolean {
  return ref.sourceKey === SOURCE.key;
}

function isSameManga(a: MangaRef, b: MangaRef): boolean {
  return a.sourceKey === b.sourceKey && a.mangaId === b.mangaId;
}

function toLibraryManga(manga: LibraryManga): LibraryManga {
  const { sourceKey, mangaId, title, coverUrl, imageReferer } = manga;
  return { sourceKey, mangaId, title, coverUrl, imageReferer };
}

// --- Favorites ---

export function isFavorite(state: LibraryState, ref: MangaRef): boolean {
  return state.favorites.some((favorite) => isSameManga(favorite, ref));
}

/** Adds the manga to favorites, or removes it when it already is one. */
export function toggleFavorite(state: LibraryState, manga: LibraryManga, now: number): LibraryState {
  if (isFavorite(state, manga)) {
    return { ...state, favorites: state.favorites.filter((favorite) => !isSameManga(favorite, manga)) };
  }
  return { ...state, favorites: [{ ...toLibraryManga(manga), addedAt: now }, ...state.favorites] };
}

// --- Progress ---

export function findProgress(state: LibraryState, ref: MangaRef): Progress | null {
  return state.progress.find((entry) => isSameManga(entry, ref)) ?? null;
}

/**
 * Records where the reader is in a manga. There is one entry per manga; the
 * most recently read manga comes first.
 */
export function saveProgress(state: LibraryState, progress: Omit<Progress, "updatedAt">, now: number): LibraryState {
  const lastPage = Math.max(progress.pageCount - 1, 0);
  const entry: Progress = {
    ...toLibraryManga(progress),
    chapterId: progress.chapterId,
    chapterName: progress.chapterName,
    page: Math.min(Math.max(progress.page, 0), lastPage),
    pageCount: progress.pageCount,
    updatedAt: now,
  };
  return { ...state, progress: [entry, ...state.progress.filter((existing) => !isSameManga(existing, progress))] };
}

/** Takes a manga out of the library: favorite, reading position and read chapters. */
export function removeManga(state: LibraryState, ref: MangaRef): LibraryState {
  const readChapters = { ...state.readChapters };
  delete readChapters[mangaKey(ref)];
  return {
    ...state,
    favorites: state.favorites.filter((entry) => !isSameManga(entry, ref)),
    progress: state.progress.filter((entry) => !isSameManga(entry, ref)),
    readChapters,
  };
}

/** Forgets everything that was read. Favorites and settings stay. */
export function clearHistory(state: LibraryState): LibraryState {
  return { ...state, progress: [], readChapters: {} };
}

/** How many chapters of a manga were read. */
export function countRead(state: LibraryState, ref: MangaRef): number {
  return state.readChapters[mangaKey(ref)]?.length ?? 0;
}

// --- Read chapters ---

export function isChapterRead(state: LibraryState, ref: MangaRef, chapterId: string): boolean {
  return state.readChapters[mangaKey(ref)]?.includes(chapterId) ?? false;
}

export function setChapterRead(state: LibraryState, ref: MangaRef, chapterId: string, read: boolean): LibraryState {
  return setChaptersRead(state, ref, [chapterId], read);
}

export function setChaptersRead(state: LibraryState, ref: MangaRef, chapterIds: readonly string[], read: boolean): LibraryState {
  const key = mangaKey(ref);
  const current = state.readChapters[key] ?? [];
  const known = new Set(current);
  const changed = new Set(chapterIds.filter((id) => known.has(id) !== read));
  if (changed.size === 0) return state;
  return { ...state, readChapters: { ...state.readChapters, [key]: read ? [...current, ...changed] : current.filter((id) => !changed.has(id)) } };
}

/**
 * The unread chapters that come before one.
 *
 * @param chapters Newest first, as the sources list them.
 */
export function unreadBefore(state: LibraryState, ref: MangaRef, chapters: readonly { id: string }[], chapterId: string): string[] {
  const index = chapters.findIndex((chapter) => chapter.id === chapterId);
  if (index < 0) return [];
  const read = new Set(state.readChapters[mangaKey(ref)]);
  return chapters.slice(index + 1).flatMap(({ id }) => (read.has(id) ? [] : [id]));
}

// --- Settings ---

export function updateSettings(state: LibraryState, changes: Partial<Settings>): LibraryState {
  return { ...state, settings: { ...state.settings, ...changes } };
}

// --- Import and load ---

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLibraryManga(value: unknown): value is Json & LibraryManga {
  return (
    isObject(value) &&
    typeof value.sourceKey === "string" &&
    typeof value.mangaId === "string" &&
    typeof value.title === "string" &&
    typeof value.coverUrl === "string" &&
    typeof value.imageReferer === "string"
  );
}

function listOf<T>(value: unknown, parse: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  return value.map(parse).filter((item): item is T => item !== null);
}

function parseFavorite(value: unknown): Favorite | null {
  if (!isLibraryManga(value)) return null;
  return { ...toLibraryManga(value), addedAt: Number(value.addedAt) || 0 };
}

function parseProgress(value: unknown): Progress | null {
  if (!isLibraryManga(value) || typeof value.chapterId !== "string") return null;
  return {
    ...toLibraryManga(value),
    chapterId: value.chapterId,
    chapterName: typeof value.chapterName === "string" ? value.chapterName : "",
    page: Math.max(Number(value.page) || 0, 0),
    pageCount: Math.max(Number(value.pageCount) || 0, 0),
    updatedAt: Number(value.updatedAt) || 0,
  };
}

function parseRecord<T>(value: unknown, parse: (item: unknown) => T | null): Record<string, T> {
  if (!isObject(value)) return {};
  const entries = Object.entries(value)
    .map(([key, item]) => [key, parse(item)] as const)
    .filter((entry): entry is readonly [string, T] => entry[1] !== null);
  return Object.fromEntries(entries);
}

/** Keys that MangaOni had in a library from when sources were installed one by one. */
function oldSourceKeys(data: Json): Set<string> {
  const isOld = (source: unknown): source is Json => isObject(source) && source.engine === "mangaoni" && source.key !== SOURCE.key;
  return new Set(listOf(data.sources, (source) => (isOld(source) && typeof source.key === "string" ? source.key : null)));
}

/** Moves what was read from MangaOni under other keys to its fixed one. */
function adoptSource(oldKeys: ReadonlySet<string>, state: LibraryState): LibraryState {
  if (oldKeys.size === 0) return state;
  const adopt = <T extends LibraryManga>(entry: T): T => (oldKeys.has(entry.sourceKey) ? { ...entry, sourceKey: SOURCE.key } : entry);

  const favorites = new Map<string, Favorite>();
  for (const favorite of state.favorites.map(adopt)) {
    if (!favorites.has(mangaKey(favorite))) favorites.set(mangaKey(favorite), favorite);
  }
  const progress = new Map<string, Progress>();
  for (const entry of state.progress.map(adopt).sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (!progress.has(mangaKey(entry))) progress.set(mangaKey(entry), entry);
  }
  const readChapters: LibraryState["readChapters"] = {};
  for (const [key, ids] of Object.entries(state.readChapters)) {
    const oldKey = [...oldKeys].find((candidate) => key.startsWith(`${candidate}::`));
    const adopted = oldKey === undefined ? key : SOURCE.key + key.slice(oldKey.length);
    readChapters[adopted] = [...new Set([...(readChapters[adopted] ?? []), ...ids])];
  }
  return { ...state, favorites: [...favorites.values()], progress: [...progress.values()], readChapters };
}

/**
 * Validates data read from storage or from an exported file. Malformed
 * entries are dropped; missing sections get their defaults.
 *
 * @throws {Error} when the data is not a Komorebi library at all.
 */
export function parseLibraryState(data: unknown): LibraryState {
  if (!isObject(data) || data.version !== 1) throw new Error("The file is not a Komorebi library");
  const settings = isObject(data.settings) ? data.settings : {};
  return adoptSource(oldSourceKeys(data), {
    version: 1,
    favorites: listOf(data.favorites, parseFavorite),
    progress: listOf(data.progress, parseProgress),
    readChapters: parseRecord(data.readChapters, (ids) =>
      Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : null,
    ),
    settings: {
      theme: THEMES.includes(settings.theme as ThemePreference) ? (settings.theme as ThemePreference) : "system",
      chaptersAhead: CHAPTERS_AHEAD_OPTIONS.find((option) => option === settings.chaptersAhead) ?? DEFAULT_CHAPTERS_AHEAD,
      hideUnreadTitles: settings.hideUnreadTitles !== false,
      paper: PAPERS.find((option) => option === settings.paper) ?? "auto",
    },
  });
}
