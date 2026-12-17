import { describe, expect, it } from "vitest";
import {
  mangadexFeedQuery,
  mangadexLanguage,
  mangadexListQuery,
  parseMangadexChapters,
  parseMangadexDetail,
  parseMangadexList,
  parseMangadexPages,
} from "./mangadex";

const manga = {
  id: "a1c7c817-4e59-43b7-9365-09675a149a6f",
  type: "manga",
  attributes: {
    title: { en: "One Piece" },
    altTitles: [{ es: "Una Pieza" }, { ja: "ワンピース" }] as Record<string, string>[],
    description: { en: "Pirates.", es: "Piratas." },
    status: "ongoing",
    tags: [{ attributes: { name: { en: "Adventure" } } }, { attributes: { name: { en: "Comedy" } } }],
  },
  relationships: [
    { type: "author", attributes: { name: "Oda Eiichiro" } },
    { type: "cover_art", attributes: { fileName: "cover.jpg" } },
  ],
};

describe("mangadexLanguage", () => {
  it("maps Keiyoushi language codes to MangaDex codes", () => {
    expect(mangadexLanguage("es")).toBe("es");
    expect(mangadexLanguage("es-419")).toBe("es-la");
    expect(mangadexLanguage("pt-BR")).toBe("pt-br");
    expect(mangadexLanguage("zh-Hans")).toBe("zh");
    expect(mangadexLanguage("zh-Hant")).toBe("zh-hk");
    expect(mangadexLanguage("en")).toBe("en");
  });
});

describe("parseMangadexList", () => {
  it("maps results, prefers the source language title, and builds the cover URL", () => {
    const list = parseMangadexList({ data: [manga], limit: 24, offset: 0, total: 60 }, "es");

    expect(list.items).toEqual([
      {
        id: manga.id,
        title: "Una Pieza",
        coverUrl: `https://uploads.mangadex.org/covers/${manga.id}/cover.jpg.512.jpg`,
      },
    ]);
    expect(list.hasNextPage).toBe(true);
  });

  it("reports no next page on the last page and falls back to any title", () => {
    const untitled = { ...manga, attributes: { ...manga.attributes, title: { ja: "ワンピース" }, altTitles: [] } };

    const list = parseMangadexList({ data: [untitled], limit: 24, offset: 48, total: 49 }, "es");

    expect(list.hasNextPage).toBe(false);
    expect(list.items[0].title).toBe("ワンピース");
  });
});

describe("parseMangadexDetail", () => {
  it("maps description, status, author and genres", () => {
    const detail = parseMangadexDetail({ data: manga }, "es");

    expect(detail).toEqual({
      id: manga.id,
      title: "Una Pieza",
      coverUrl: `https://uploads.mangadex.org/covers/${manga.id}/cover.jpg.512.jpg`,
      description: "Piratas.",
      status: "Ongoing",
      author: "Oda Eiichiro",
      genres: ["Adventure", "Comedy"],
      url: `https://mangadex.org/title/${manga.id}`,
    });
  });
});

describe("parseMangadexChapters", () => {
  it("maps readable chapters and skips chapters hosted on an external site", () => {
    const chapters = parseMangadexChapters({
      data: [
        {
          id: "c2",
          attributes: { volume: "1", chapter: "2", title: "Second", publishAt: "2024-03-02T10:00:00+00:00", pages: 20, externalUrl: null },
          relationships: [{ type: "scanlation_group", attributes: { name: "Group A" } }],
        },
        {
          id: "c-ext",
          attributes: { volume: null, chapter: "3", title: null, publishAt: "2024-03-03T10:00:00+00:00", pages: 0, externalUrl: "https://mangaplus.example/3" },
          relationships: [],
        },
        {
          id: "c-oneshot",
          attributes: { volume: null, chapter: null, title: null, publishAt: "2024-01-01T00:00:00+00:00", pages: 8, externalUrl: null },
          relationships: [],
        },
      ],
    });

    expect(chapters).toEqual([
      { id: "c2", name: "Vol. 1 Ch. 2 - Second", number: 2, scanlator: "Group A", date: "2024-03-02" },
      { id: "c-oneshot", name: "Oneshot", number: null, scanlator: "", date: "2024-01-01" },
    ]);
  });
});

describe("parseMangadexPages", () => {
  it("builds page URLs from the at-home server response", () => {
    const pages = parseMangadexPages({ baseUrl: "https://node.example", chapter: { hash: "abc", data: ["1.png", "2.png"] } });

    expect(pages).toEqual(["https://node.example/data/abc/1.png", "https://node.example/data/abc/2.png"]);
  });

  it("fails when the chapter has no pages", () => {
    expect(() => parseMangadexPages({ baseUrl: "https://node.example", chapter: { hash: "abc", data: [] } })).toThrow(/no pages/i);
  });
});

describe("MangaDex language filter", () => {
  it("asks for the language of the source", () => {
    expect(mangadexListQuery("es", 1).getAll("availableTranslatedLanguage[]")).toEqual(["es"]);
    expect(mangadexFeedQuery("es", 0).getAll("translatedLanguage[]")).toEqual(["es"]);
  });

  it("sends no language filter for the multi-language source", () => {
    // The catalog lists MangaDex with language "all"; the API answers 400 to that value.
    expect(mangadexListQuery("all", 1).has("availableTranslatedLanguage[]")).toBe(false);
    expect(mangadexFeedQuery("all", 0).has("translatedLanguage[]")).toBe(false);
  });

  it("pages lists and feeds by offset", () => {
    expect(mangadexListQuery("es", 3).get("offset")).toBe(String(2 * Number(mangadexListQuery("es", 1).get("limit"))));
    expect(mangadexFeedQuery("es", 0).get("offset")).toBe("0");
  });
});
