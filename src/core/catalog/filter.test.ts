import { describe, expect, it } from "vitest";
import { filterCatalog } from "./filter";
import type { CatalogSource } from "./types";

function source(name: string, lang: string, baseUrl = `https://${name.toLowerCase().replace(/\W+/g, "")}.example`): CatalogSource {
  return { id: `${name}:${lang}`, name, lang, baseUrl, rating: "safe", extensionName: name, pkg: name, iconUrl: "", version: "1" };
}

const catalog = [
  source("Zeta Scans", "en"),
  source("InManga", "es", "https://inmanga.com"),
  source("MangaDex", "en", "https://mangadex.org"),
  source("MangaDex", "es", "https://mangadex.org"),
  source("Alpha Reader", "en"),
];

const names = (sources: CatalogSource[]) => sources.map((item) => `${item.name} (${item.lang})`);

describe("filterCatalog", () => {
  it("lists the sources of one language by name when nothing is searched", () => {
    expect(names(filterCatalog(catalog, { language: "en", query: "" }))).toEqual(["Alpha Reader (en)", "MangaDex (en)", "Zeta Scans (en)"]);
  });

  it("lists every language when no language is chosen", () => {
    expect(filterCatalog(catalog, { language: null, query: " " })).toHaveLength(5);
  });

  it("finds a source by name even when it is in another language", () => {
    expect(names(filterCatalog(catalog, { language: "en", query: "inmanga" }))).toEqual(["InManga (es)"]);
  });

  it("puts names that start with the search first, then the chosen language", () => {
    expect(names(filterCatalog(catalog, { language: "es", query: "Manga" }))).toEqual(["MangaDex (es)", "MangaDex (en)", "InManga (es)"]);
  });

  it("ranks the source the reader typed above longer names that only contain it", () => {
    const lookalikes = [source("ZinManga.art", "en"), source("Zinmanga.net", "en"), source("InManga", "es"), source("Merlin Manga", "tr", "https://merlinmanga.com")];

    expect(names(filterCatalog(lookalikes, { language: "en", query: "inmanga" }))[0]).toBe("InManga (es)");
  });

  it("matches the site address and ignores case and surrounding spaces", () => {
    expect(names(filterCatalog(catalog, { language: "en", query: "  INMANGA.COM " }))).toEqual(["InManga (es)"]);
  });

  it("returns nothing when no source matches", () => {
    expect(filterCatalog(catalog, { language: "en", query: "nothing like this" })).toEqual([]);
  });
});
