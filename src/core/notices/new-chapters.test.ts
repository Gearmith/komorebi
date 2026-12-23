import { describe, expect, it } from "vitest";
import { emptyLibrary, setChapterRead, toggleFavorite } from "../library/library";
import { SOURCE } from "../source/source";
import { buildNotices, findNews, nextToCheck, unannounced } from "./new-chapters";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const manga = (id: string) => ({ sourceKey: SOURCE.key, mangaId: id, title: `Manga ${id}`, coverUrl: "c", imageReferer: "r" });
const chapters = (...numbers: number[]) => numbers.map((number) => ({ id: `c${number}`, name: `Capítulo ${number} — Spoiler`, number, scanlator: "", date: "" }));
const library = toggleFavorite(emptyLibrary(), manga("a"), 1);
const known = (latestId: string, checkedAt = NOW - DAY) => ({ latestId, checkedAt });

describe("findNews", () => {
  it("counts the chapters after the one already known", () => {
    expect(findNews(library, manga("a"), chapters(5, 4, 3), known("c3"), NOW)).toEqual({ manga: manga("a"), chapter: chapters(5)[0], count: 2 });
  });

  it("says nothing without a newer chapter, on the first check or after a long time without checks", () => {
    expect(findNews(library, manga("a"), chapters(5, 4), known("c5"), NOW)).toBeNull();
    expect(findNews(library, manga("a"), chapters(5, 4), null, NOW)).toBeNull();
    expect(findNews(library, manga("a"), chapters(5, 4), known("c4", NOW - 8 * DAY), NOW)).toBeNull();
    expect(findNews(library, manga("a"), [], known("c4"), NOW)).toBeNull();
  });

  it("leaves out chapters already read", () => {
    expect(findNews(setChapterRead(library, manga("a"), "c5", true), manga("a"), chapters(5, 4), known("c4"), NOW)).toBeNull();
  });

  it("does not announce an old chapter when the newest one is taken down", () => {
    expect(findNews(library, manga("a"), chapters(4, 3), known("c5"), NOW)).toBeNull();
  });
});

describe("nextToCheck", () => {
  it("takes readable manga, those never checked or checked longest ago first", () => {
    let state = ["a", "b", "c"].reduce((current, id, index) => toggleFavorite(current, manga(id), index), emptyLibrary());
    state = toggleFavorite(state, { ...manga("old"), sourceKey: "1889" }, 9);
    const checks = { [`${SOURCE.key}::a`]: known("x", 20), [`${SOURCE.key}::b`]: known("x", 10) };
    expect(nextToCheck(state, checks, 2).map((entry) => entry.mangaId)).toEqual(["c", "b"]);
  });
});

describe("buildNotices", () => {
  const news = (id: string, count = 1) => ({ manga: manga(id), chapter: chapters(5)[0], count });

  it("names the chapter without its title, which may tell the story", () => {
    expect(buildNotices([news("a")])).toEqual([{ title: "Manga a", body: "Ya salió el capítulo 5", url: `/manga?s=${SOURCE.key}&m=a`, tag: `${SOURCE.key}::a` }]);
    expect(buildNotices([news("a", 3)])[0].body).toBe("3 capítulos nuevos, hasta el capítulo 5");
  });

  it("joins many in one", () => {
    expect(buildNotices(["a", "b", "c", "d"].map((id) => news(id)))).toEqual([
      { title: "4 mangas con capítulos nuevos", body: "Manga a, Manga b, Manga c y 1 más", url: "/", tag: "new-chapters" },
    ]);
    expect(buildNotices([])).toEqual([]);
  });
});

describe("unannounced", () => {
  const news = ["a", "b", "c", "d"].map((id) => ({ manga: manga(id), chapter: chapters(5)[0], count: 1 }));

  it("finds the manga of the notices that reached nobody", () => {
    const [first, second] = [news.slice(0, 2), buildNotices(news.slice(0, 2))[1]];
    expect([...unannounced(first, [second])]).toEqual([`${SOURCE.key}::b`]);
    expect(unannounced(first, []).size).toBe(0);
    expect(unannounced(news, buildNotices(news)).size).toBe(4);
  });
});
