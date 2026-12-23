import { describe, expect, it } from "vitest";
import {
  clearHistory,
  emptyLibrary,
  findProgress,
  isChapterRead,
  isFavorite,
  mangaKey,
  parseLibraryState,
  removeManga,
  saveProgress,
  setChapterRead,
  setChaptersRead,
  toggleFavorite,
  unreadBefore,
  updateSettings,
} from "./library";
import { SOURCE } from "../source/source";
import type { LibraryManga } from "./types";

const onePiece: LibraryManga = {
  sourceKey: "1889",
  mangaId: "One-Piece__guid",
  title: "One Piece",
  coverUrl: "https://cdn.example/op.jpg",
  imageReferer: "https://inmanga.com/",
};

const naruto: LibraryManga = { ...onePiece, mangaId: "Naruto__guid", title: "Naruto" };

describe("favorites", () => {
  it("toggles a manga in and out of favorites, newest first", () => {
    let state = toggleFavorite(emptyLibrary(), onePiece, 10);
    state = toggleFavorite(state, naruto, 20);

    expect(state.favorites.map((favorite) => favorite.title)).toEqual(["Naruto", "One Piece"]);
    expect(isFavorite(state, onePiece)).toBe(true);

    state = toggleFavorite(state, onePiece, 30);

    expect(isFavorite(state, onePiece)).toBe(false);
    expect(state.favorites).toEqual([{ ...naruto, addedAt: 20 }]);
  });

  it("tells apart the same manga id on different sources", () => {
    const state = toggleFavorite(emptyLibrary(), onePiece, 10);

    expect(isFavorite(state, { sourceKey: "other", mangaId: onePiece.mangaId })).toBe(false);
  });
});

describe("progress", () => {
  it("remembers chapter and page per manga and resumes there", () => {
    let state = saveProgress(emptyLibrary(), { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: 4, pageCount: 20 }, 100);
    state = saveProgress(state, { ...naruto, chapterId: "n7", chapterName: "Capítulo 7", page: 0, pageCount: 18 }, 200);

    expect(findProgress(state, onePiece)).toEqual({
      ...onePiece,
      chapterId: "c1",
      chapterName: "Capítulo 1",
      page: 4,
      pageCount: 20,
      updatedAt: 100,
    });
    expect(findProgress(state, naruto)?.chapterId).toBe("n7");
    expect(findProgress(state, { sourceKey: "x", mangaId: "y" })).toBeNull();
  });

  it("keeps one entry per manga and lists the most recently read first", () => {
    let state = saveProgress(emptyLibrary(), { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: 4, pageCount: 20 }, 100);
    state = saveProgress(state, { ...naruto, chapterId: "n7", chapterName: "Capítulo 7", page: 0, pageCount: 18 }, 200);
    state = saveProgress(state, { ...onePiece, chapterId: "c2", chapterName: "Capítulo 2", page: 9, pageCount: 19 }, 300);

    expect(state.progress.map((entry) => [entry.title, entry.chapterId, entry.page])).toEqual([
      ["One Piece", "c2", 9],
      ["Naruto", "n7", 0],
    ]);
  });

  it("clamps the page into the chapter's range", () => {
    const state = saveProgress(emptyLibrary(), { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: 99, pageCount: 20 }, 1);
    const negative = saveProgress(emptyLibrary(), { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: -3, pageCount: 20 }, 1);

    expect(findProgress(state, onePiece)?.page).toBe(19);
    expect(findProgress(negative, onePiece)?.page).toBe(0);
  });

  it("takes a manga out of the library, and leaves the others", () => {
    let state = toggleFavorite(toggleFavorite(emptyLibrary(), naruto, 1), onePiece, 2);
    state = saveProgress(state, { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: 4, pageCount: 20 }, 100);
    state = setChapterRead(state, onePiece, "c0", true);

    state = removeManga(state, onePiece);

    expect(findProgress(state, onePiece)).toBeNull();
    expect(isChapterRead(state, onePiece, "c0")).toBe(false);
    expect(state.favorites.map((favorite) => favorite.title)).toEqual(["Naruto"]);
  });
});

describe("read chapters", () => {
  it("marks and unmarks chapters as read without duplicates", () => {
    let state = setChapterRead(emptyLibrary(), onePiece, "c1", true);
    state = setChapterRead(state, onePiece, "c1", true);
    state = setChapterRead(state, onePiece, "c2", true);

    expect(state.readChapters[mangaKey(onePiece)]).toEqual(["c1", "c2"]);
    expect(isChapterRead(state, onePiece, "c1")).toBe(true);
    expect(isChapterRead(state, naruto, "c1")).toBe(false);

    state = setChapterRead(state, onePiece, "c1", false);

    expect(isChapterRead(state, onePiece, "c1")).toBe(false);
    expect(isChapterRead(state, onePiece, "c2")).toBe(true);
  });
});

describe("chapters before another", () => {
  // Newest first, as the sources list them.
  const chapters = ["c4", "c3", "c2", "c1"].map((id) => ({ id }));

  it("finds the unread ones, without the chapter itself or the newer ones", () => {
    const state = setChapterRead(emptyLibrary(), onePiece, "c2", true);
    expect(unreadBefore(state, onePiece, chapters, "c3")).toEqual(["c1"]);
    expect(unreadBefore(state, onePiece, chapters, "c1")).toEqual([]);
    expect(unreadBefore(state, onePiece, chapters, "gone")).toEqual([]);
  });

  it("marks them together, and undoing leaves what was read before", () => {
    const before = setChapterRead(emptyLibrary(), onePiece, "c2", true);
    const marked = setChaptersRead(before, onePiece, ["c1", "c2"], true);
    expect(marked.readChapters[mangaKey(onePiece)]).toEqual(["c2", "c1"]);
    expect(setChaptersRead(marked, onePiece, ["c1"], false)).toEqual(before);
    expect(setChaptersRead(marked, onePiece, ["c1", "c2"], true)).toBe(marked);
  });
});

describe("settings", () => {
  it("reads the stored paper and the choice of showing titles", () => {
    const stored = { ...emptyLibrary(), settings: { paper: "warm", hideUnreadTitles: false } };
    expect(parseLibraryState(stored).settings).toMatchObject({ paper: "warm", hideUnreadTitles: false });
  });

  it("updates only the given settings", () => {
    const state = updateSettings(emptyLibrary(), { theme: "dark" });

    expect(state.settings).toEqual({ theme: "dark", chaptersAhead: 3, hideUnreadTitles: true, paper: "auto" });
  });
});

describe("parseLibraryState", () => {
  it("round-trips an exported library", () => {
    let state = toggleFavorite(emptyLibrary(), onePiece, 10);
    state = saveProgress(state, { ...onePiece, chapterId: "c1", chapterName: "Capítulo 1", page: 4, pageCount: 20 }, 100);
    state = setChapterRead(state, onePiece, "c0", true);

    expect(parseLibraryState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it("fills missing sections with defaults", () => {
    expect(parseLibraryState({ version: 1, favorites: [{ ...onePiece, addedAt: 5 }] })).toEqual({
      ...emptyLibrary(),
      favorites: [{ ...onePiece, addedAt: 5 }],
    });
  });

  it("drops malformed entries instead of failing the whole import", () => {
    const state = parseLibraryState({
      version: 1,
      favorites: [{ ...onePiece, addedAt: 5 }, { title: "no ids" }, null, "text"],
      settings: { theme: "neon", chaptersAhead: 1000, hideUnreadTitles: "no", paper: "pink" },
    });

    expect(state.favorites).toHaveLength(1);
    expect(state.settings).toEqual({ theme: "system", chaptersAhead: 3, hideUnreadTitles: true, paper: "auto" });
  });

  it.each([null, "text", 42, [], { version: 2 }, {}])("rejects %j as not a Komorebi library", (input) => {
    expect(() => parseLibraryState(input)).toThrow(/not a Komorebi library/i);
  });
});

describe("a library from when sources were installed", () => {
  const source = (key: string, engine: string) => ({ key, name: engine, lang: "es", baseUrl: "https://site.test", engine, iconUrl: "", repositoryUrl: null });
  const at = (sourceKey: string, mangaId = "/manga/one-piece/"): LibraryManga => ({ ...onePiece, sourceKey, mangaId });
  const position = (sourceKey: string, chapterId: string, updatedAt: number) => ({ ...at(sourceKey), chapterId, chapterName: chapterId, page: 1, pageCount: 9, updatedAt });
  const manual = "manual:https://manga-oni.com|es";

  it("keeps everything read from MangaOni installed from the catalog, and drops the list of sources", () => {
    const stored = { version: 1, sources: [source(SOURCE.key, "mangaoni")], repositories: [], favorites: [{ ...at(SOURCE.key), addedAt: 1 }], progress: [position(SOURCE.key, "c2", 5)], readChapters: { [mangaKey(at(SOURCE.key))]: ["c1"] } };
    const state = parseLibraryState(stored);

    expect(state).toEqual({ ...emptyLibrary(), favorites: stored.favorites, progress: stored.progress, readChapters: stored.readChapters });
  });

  it("moves MangaOni added by hand to the fixed key, joining both when there were two", () => {
    const state = parseLibraryState({
      version: 1,
      sources: [source(SOURCE.key, "mangaoni"), source(manual, "mangaoni")],
      favorites: [{ ...at(manual), addedAt: 2 }, { ...at(SOURCE.key), addedAt: 1 }],
      progress: [position(SOURCE.key, "c1", 5), position(manual, "c3", 9)],
      readChapters: { [mangaKey(at(SOURCE.key))]: ["c1"], [mangaKey(at(manual))]: ["c1", "c2"] },
    });

    expect(state.favorites).toEqual([{ ...at(SOURCE.key), addedAt: 2 }]);
    expect(state.progress).toEqual([position(SOURCE.key, "c3", 9)]);
    expect(state.readChapters).toEqual({ [mangaKey(at(SOURCE.key))]: ["c1", "c2"] });
  });

  it("leaves what came from other sites as it was", () => {
    const stored = { version: 1, sources: [source("1889", "inmanga"), source(manual, "mangaoni")], favorites: [{ ...onePiece, addedAt: 1 }], readChapters: { [mangaKey(onePiece)]: ["c1"] } };

    expect(parseLibraryState(stored)).toMatchObject({ favorites: stored.favorites, readChapters: stored.readChapters });
  });
});

describe("clearHistory", () => {
  it("forgets what was read and keeps favorites", () => {
    const ref = { sourceKey: "s", mangaId: "m", title: "M", coverUrl: "", imageReferer: "" };
    let state = toggleFavorite(emptyLibrary(), ref, 1);
    const before = state;
    state = saveProgress(state, { ...ref, chapterId: "1", chapterName: "1", page: 0, pageCount: 2 }, 2);
    state = setChapterRead(state, ref, "1", true);
    expect(clearHistory(state)).toEqual(before);
  });
});
