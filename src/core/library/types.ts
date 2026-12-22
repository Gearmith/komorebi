import type { EngineId, IncompatibleReason } from "../engines/types";

export interface Repository {
  url: string;
  name: string;
  addedAt: number;
}

/** A source the reader can use: it has an engine that reads it. */
export interface InstalledSource {
  /** Stable key: the repository source id, or a generated one for manual sources. */
  key: string;
  name: string;
  lang: string;
  baseUrl: string;
  engine: EngineId;
  iconUrl: string;
  /** Repository the source came from; `null` for a manually added source. */
  repositoryUrl: string | null;
}

export interface MangaRef {
  sourceKey: string;
  mangaId: string;
}

/** What the library keeps about a manga so it can show it without the network. */
export interface LibraryManga extends MangaRef {
  title: string;
  coverUrl: string;
  imageReferer: string;
}

export interface Favorite extends LibraryManga {
  addedAt: number;
}

/** Where the reader stopped in a manga. `page` is zero-based. */
export interface Progress extends LibraryManga {
  chapterId: string;
  chapterName: string;
  page: number;
  pageCount: number;
  updatedAt: number;
}

export type ThemePreference = "system" | "light" | "dark";

/** How many chapters after the current one are saved on the device. 0 turns saving off. */
export const CHAPTERS_AHEAD_OPTIONS = [0, 1, 3, 5] as const;
export type ChaptersAhead = (typeof CHAPTERS_AHEAD_OPTIONS)[number];

/** Tone behind the pages of the reader. `auto` is white in the light theme and night in the dark one. */
export const PAPERS = ["auto", "white", "warm", "night"] as const;
export type Paper = (typeof PAPERS)[number];

export interface Settings {
  theme: ThemePreference;
  chaptersAhead: ChaptersAhead;
  showAdultSources: boolean;
  /** The title of a chapter often tells what happens in it. */
  hideUnreadTitles: boolean;
  paper: Paper;
}

export interface LibraryState {
  version: 1;
  repositories: Repository[];
  sources: InstalledSource[];
  /** Sources that were checked and cannot be read, by source key. */
  incompatible: Record<string, IncompatibleReason>;
  favorites: Favorite[];
  /** One entry per manga, most recently read first. */
  progress: Progress[];
  /** Finished chapter ids, by manga key. */
  readChapters: Record<string, string[]>;
  settings: Settings;
}
