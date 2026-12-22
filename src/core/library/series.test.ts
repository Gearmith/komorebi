import { describe, expect, it } from "vitest";
import type { Chapter } from "../engines/types";
import type { LibraryState } from "./types";
import { emptyLibrary, saveProgress, setChapterRead, toggleFavorite } from "./library";
import { alsoReading, digestSeries, followedManga, newChapters, notStarted, parseSeries, type SeriesDigest } from "./series";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 22, 10).getTime();
const chapter = (id: string, date = ""): Chapter => ({ id, name: `Capítulo ${id}`, number: Number(id), scanlator: "", date });
const manga = (mangaId: string) => ({ sourceKey: "s", mangaId, title: mangaId, coverUrl: "c", imageReferer: "r" });
const digest = (id: string, changes: Partial<SeriesDigest> = {}): SeriesDigest => ({
  total: 10,
  latest: { id, name: `Capítulo ${id}`, number: Number(id), date: "" },
  changedAt: null,
  checkedAt: NOW,
  ...changes,
});

describe("digestSeries", () => {
  it("keeps how many chapters there are and the newest one", () => {
    expect(digestSeries([chapter("3", "2026-12-01"), chapter("2")], null, NOW)).toEqual({
      total: 2,
      latest: { id: "3", name: "Capítulo 3", number: 3, date: "2026-12-01" },
      changedAt: null,
      checkedAt: NOW,
    });
  });

  it("notes when a newer chapter came out, and remembers it on later checks", () => {
    const first = digestSeries([chapter("2")], null, NOW - 2 * DAY);
    const second = digestSeries([chapter("3"), chapter("2")], first, NOW - DAY);
    expect(second?.changedAt).toBe(NOW - DAY);
    expect(digestSeries([chapter("3"), chapter("2")], second, NOW)?.changedAt).toBe(NOW - DAY);
  });

  it("has nothing to keep for a manga without chapters", () => {
    expect(digestSeries([], null, NOW)).toBeNull();
  });
});

describe("followedManga", () => {
  it("lists what is being read and the favorites once each, the last read first", () => {
    let state = toggleFavorite(emptyLibrary(), manga("a"), 1);
    state = toggleFavorite(state, manga("b"), 2);
    state = saveProgress(state, { ...manga("a"), chapterId: "1", chapterName: "1", page: 0, pageCount: 2 }, 3);
    expect(followedManga(state).map((entry) => entry.mangaId)).toEqual(["a", "b"]);
  });
});

describe("newChapters", () => {
  const state = toggleFavorite(toggleFavorite(emptyLibrary(), manga("a"), 1), manga("b"), 2);

  it("shows recent chapters, the newest first, and leaves old ones out", () => {
    const series = {
      "s::a": digest("9", { changedAt: NOW - DAY }),
      "s::b": digest("5", { latest: { id: "5", name: "Capítulo 5", number: 5, date: "2026-12-22" } }),
    };
    expect(newChapters(state, series, NOW).map((entry) => entry.chapter.id)).toEqual(["5", "9"]);
    expect(newChapters(state, { "s::a": digest("9", { latest: { id: "9", name: "9", number: 9, date: "2026-09-03" } }) }, NOW)).toEqual([]);
    expect(newChapters(state, { "s::a": digest("9", { changedAt: NOW - 40 * DAY }) }, NOW)).toEqual([]);
  });

  it("leaves out a chapter already read or being read", () => {
    const series = { "s::a": digest("9", { changedAt: NOW }) };
    expect(newChapters(setChapterRead(state, manga("a"), "9", true), series, NOW)).toEqual([]);
    const reading = saveProgress(state, { ...manga("a"), chapterId: "9", chapterName: "9", page: 0, pageCount: 2 }, NOW);
    expect(newChapters(reading, series, NOW)).toEqual([]);
  });
});

describe("alsoReading", () => {
  const read = (state: LibraryState, id: string, chapterId: string, page: number, now: number) =>
    saveProgress(state, { ...manga(id), chapterId, chapterName: chapterId, page, pageCount: 10 }, now);
  const ids = (state: LibraryState, series = {}) => alsoReading(state, series).map((entry) => entry.mangaId);

  it("lists what is being read except the last one, the most recent first", () => {
    expect(ids(read(read(read(emptyLibrary(), "a", "1", 2, 1), "b", "1", 2, 2), "c", "1", 2, 3))).toEqual(["b", "a"]);
    expect(ids(read(emptyLibrary(), "a", "1", 2, 1))).toEqual([]);
  });

  it("leaves out a manga read to the end of its newest chapter, until another comes out", () => {
    const state = read(read(emptyLibrary(), "a", "9", 9, 1), "b", "1", 2, 2);
    expect(ids(state, { "s::a": digest("9") })).toEqual([]);
    expect(ids(state, { "s::a": digest("10") })).toEqual(["a"]);
    expect(ids(state)).toEqual(["a"]);
    expect(ids(read(read(emptyLibrary(), "a", "9", 5, 1), "b", "1", 2, 2), { "s::a": digest("9") })).toEqual(["a"]);
  });
});

describe("notStarted", () => {
  it("lists the favorites that were never opened", () => {
    let state = ["a", "b", "c"].reduce((library, id, index) => toggleFavorite(library, manga(id), index), emptyLibrary());
    state = saveProgress(state, { ...manga("a"), chapterId: "1", chapterName: "1", page: 0, pageCount: 2 }, 3);
    state = setChapterRead(state, manga("b"), "1", true);
    expect(notStarted(state).map((entry) => entry.mangaId)).toEqual(["c"]);
  });
});

describe("parseSeries", () => {
  it("drops entries that are not digests", () => {
    expect(parseSeries({ a: digest("1"), b: { total: "x" }, c: null })).toEqual({ a: digest("1") });
    expect(parseSeries("nonsense")).toEqual({});
  });
});
