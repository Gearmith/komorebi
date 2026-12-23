export interface MangaRef {
  /** The key of `SOURCE` for everything the app can read; entries of sources it no longer reads keep theirs. */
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
  /** The title of a chapter often tells what happens in it. */
  hideUnreadTitles: boolean;
  paper: Paper;
}

export interface LibraryState {
  version: 1;
  favorites: Favorite[];
  /** One entry per manga, most recently read first. */
  progress: Progress[];
  /** Finished chapter ids, by manga key. */
  readChapters: Record<string, string[]>;
  settings: Settings;
}
