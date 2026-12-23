import { describe, expect, it } from "vitest";
import { clearHistory, emptyLibrary, saveProgress, setChapterRead, toggleFavorite, updateSettings } from "./library";
import { mergeLibraries, sameLibrary } from "./merge";
import type { LibraryState } from "./types";

const manga = (mangaId: string) => ({ sourceKey: "s", mangaId, title: mangaId, coverUrl: "c", imageReferer: "r" });
const read = (state: LibraryState, id: string, chapterId: string, now: number) =>
  saveProgress(state, { ...manga(id), chapterId, chapterName: chapterId, page: 0, pageCount: 5 }, now);
const ids = (entries: { mangaId: string }[]) => entries.map((entry) => entry.mangaId);
const EMPTY = emptyLibrary();

describe("mergeLibraries", () => {
  it("restores the copy on a new device", () => {
    const copy = updateSettings(setChapterRead(read(toggleFavorite(EMPTY, manga("a"), 1), "a", "c1", 2), manga("a"), "c0", true), { theme: "dark" });
    expect(sameLibrary(mergeLibraries(null, EMPTY, copy), copy)).toBe(true);
  });

  it("joins what two devices had before their first copy", () => {
    const merged = mergeLibraries(null, toggleFavorite(EMPTY, manga("a"), 1), toggleFavorite(EMPTY, manga("b"), 2));
    expect(ids(merged.favorites)).toEqual(["b", "a"]);
  });

  it("keeps the latest reading position of each manga", () => {
    const base = read(EMPTY, "a", "c1", 1);
    const merged = mergeLibraries(base, read(base, "a", "c2", 5), read(read(base, "a", "c3", 9), "b", "c1", 3));
    expect(merged.progress.map((entry) => [entry.mangaId, entry.chapterId])).toEqual([["a", "c3"], ["b", "c1"]]);
  });

  it("joins the chapters read on each device, and respects one unmarked on either", () => {
    const base = setChapterRead(setChapterRead(EMPTY, manga("a"), "c1", true), manga("a"), "c2", true);
    const local = setChapterRead(base, manga("a"), "c3", true);
    const remote = setChapterRead(setChapterRead(base, manga("a"), "c1", false), manga("a"), "c4", true);
    expect(mergeLibraries(base, local, remote).readChapters).toEqual({ "s::a": ["c2", "c3", "c4"] });
    expect(sameLibrary(mergeLibraries(base, remote, local), mergeLibraries(base, local, remote))).toBe(true);
  });

  it("removes what the other device removed", () => {
    const base = read(toggleFavorite(toggleFavorite(EMPTY, manga("a"), 1), manga("b"), 2), "a", "c1", 3);
    const remote = clearHistory(toggleFavorite(base, manga("a"), 4));
    const merged = mergeLibraries(base, base, remote);
    expect(ids(merged.favorites)).toEqual(["b"]);
    expect(merged.progress).toEqual([]);
  });

  it("keeps a manga read here after the other device removed it", () => {
    const base = read(EMPTY, "a", "c1", 1);
    expect(mergeLibraries(base, read(base, "a", "c2", 5), clearHistory(base)).progress[0].chapterId).toBe("c2");
  });

  it("goes back to the position of an imported file", () => {
    const base = read(EMPTY, "a", "c9", 9);
    const imported = read(EMPTY, "a", "c2", 2);
    expect(mergeLibraries(base, imported, base).progress[0].chapterId).toBe("c2");
    expect(mergeLibraries(base, base, imported).progress[0].chapterId).toBe("c2");
  });

  it("takes each setting from the device that changed it", () => {
    const merged = mergeLibraries(EMPTY, updateSettings(EMPTY, { theme: "dark" }), updateSettings(EMPTY, { chaptersAhead: 5 }));
    expect(merged.settings).toMatchObject({ theme: "dark", chaptersAhead: 5 });
  });
});

describe("sameLibrary", () => {
  it("ignores the order of read chapters and of keys, which the database does not keep", () => {
    const a = { ...EMPTY, readChapters: { x: ["1", "2"], y: ["3"] } };
    expect(sameLibrary(a, { ...EMPTY, readChapters: { y: ["3"], x: ["2", "1"] } })).toBe(true);
    expect(sameLibrary(a, { ...EMPTY, readChapters: { x: ["1"], y: ["3"] } })).toBe(false);
    expect(sameLibrary({ ...EMPTY, readChapters: { x: [] } }, EMPTY)).toBe(true);
  });
});
