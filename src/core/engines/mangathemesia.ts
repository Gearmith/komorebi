import * as cheerio from "cheerio";
import { chapterNumber, cleanText, fromSiteId, imageUrl, originOf, toSiteId, trimBase } from "./html";
import { getText } from "./http";
import type { BrowseKind, Chapter, MangaDetail, MangaList, SourceContext, SourceEngine } from "./types";
import { SourceError } from "./types";

/*
 * MangaThemesia (also sold as MangaReader / MangaStream) is a WordPress
 * theme used by many scanlation sites. Selectors follow the Keiyoushi
 * `mangathemesia` multisrc library.
 */

const LIST_ITEM = ".listupd .bs .bsx, .utao .uta .imgu, .listo .bs .bsx";
const NEXT_PAGE = ".hpage a.r, .pagination a.next, a.next.page-numbers";
const CHAPTER_ITEM = "div.bxcl li, div.cl li, #chapterlist li";
const READER_IMAGES = /"images"\s*:\s*(\[[^\]]*\])/;
/** Directory that holds the series list; it varies between sites. */
const SERIES_DIRECTORIES = ["/manga", "/series", "/comics", "/komik"];

export function parseThemesiaList(html: string, baseUrl: string): MangaList {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const items = $(LIST_ITEM)
    .toArray()
    .map((element) => {
      const item = $(element);
      const link = item.find("a[href]").first();
      return {
        id: toSiteId(link.attr("href"), baseUrl),
        title: cleanText(link.attr("title") || item.find(".tt").first().text() || link.text()),
        coverUrl: imageUrl(item.find("img").first(), baseUrl),
      };
    })
    .filter((item) => item.id && item.title && !seen.has(item.id) && seen.add(item.id));
  return { items, hasNextPage: items.length > 0 && $(NEXT_PAGE).length > 0 };
}

export function parseThemesiaDetail(html: string, mangaId: string, baseUrl: string): MangaDetail {
  const $ = cheerio.load(html);
  const title = cleanText($("h1.entry-title, .ts-breadcrumb li:last-child span").first().text());
  if (!title) throw new SourceError("not-found", "Manga not found on the source");

  const infoValue = (labels: RegExp) =>
    cleanText(
      $(".tsinfo .imptdt, .infotable tr, .fmed")
        .filter((_, row) => labels.test($(row).text()))
        .first()
        .find("i, td:last-child, span")
        .first()
        .text(),
    );

  return {
    id: mangaId,
    title,
    coverUrl: imageUrl($(".infomanga > div[itemprop=image] img, .thumb img").first(), baseUrl),
    description: cleanText($(".entry-content[itemprop=description], .desc").first().text()),
    status: infoValue(/^\s*(status|estado)/i),
    author: infoValue(/^\s*(author|autor)/i),
    genres: $(".mgen a, .seriestugenre a")
      .toArray()
      .map((genre) => cleanText($(genre).text()))
      .filter(Boolean),
    url: fromSiteId(mangaId, baseUrl),
  };
}

export function parseThemesiaChapters(html: string, baseUrl: string): Chapter[] {
  const $ = cheerio.load(html);
  return $(CHAPTER_ITEM)
    .toArray()
    .map((element) => {
      const item = $(element);
      const link = item.find("a[href]").first();
      const name = cleanText(item.find(".chapternum, .lch a").first().text() || link.text());
      const dataNumber = Number.parseFloat(item.attr("data-num") ?? "");
      return {
        id: toSiteId(link.attr("href"), baseUrl),
        name,
        number: Number.isFinite(dataNumber) ? dataNumber : chapterNumber(name),
        scanlator: "",
        date: cleanText(item.find(".chapterdate").first().text()),
      };
    })
    .filter((chapter) => chapter.id && chapter.name);
}

export function parseThemesiaPages(html: string, baseUrl: string): string[] {
  const fromScript = html.match(READER_IMAGES);
  if (fromScript) {
    try {
      const images = (JSON.parse(fromScript[1]) as string[]).filter(Boolean);
      if (images.length > 0) return images;
    } catch {
      // Fall through to the rendered images.
    }
  }
  const $ = cheerio.load(html);
  const pages = $("div#readerarea img")
    .toArray()
    .map((element) => imageUrl($(element), baseUrl))
    .filter(Boolean);
  if (pages.length === 0) throw new SourceError("parse", "The source returned no pages for this chapter");
  return [...new Set(pages)];
}

async function browse(source: SourceContext, kind: BrowseKind, page: number): Promise<MangaList> {
  const order = kind === "popular" ? "popular" : "update";
  let lastError: unknown = new SourceError("parse", "The source has no series list");
  for (const directory of SERIES_DIRECTORIES) {
    try {
      const html = await getText(`${trimBase(source.baseUrl)}${directory}/?page=${page}&order=${order}`);
      const list = parseThemesiaList(html, source.baseUrl);
      if (list.items.length > 0 || page > 1) return list;
    } catch (error) {
      if (!(error instanceof SourceError) || error.kind !== "not-found") throw error;
      lastError = error;
    }
  }
  throw lastError;
}

export const mangathemesiaEngine: SourceEngine = {
  id: "mangathemesia",

  imageReferer: (source) => `${originOf(source.baseUrl)}/`,

  browse,

  async search(source, query, page) {
    const pagePath = page > 1 ? `/page/${page}` : "";
    const url = `${trimBase(source.baseUrl)}${pagePath}/?s=${encodeURIComponent(query)}`;
    return parseThemesiaList(await getText(url), source.baseUrl);
  },

  async manga(source, mangaId) {
    const html = await getText(fromSiteId(mangaId, source.baseUrl), { referer: `${originOf(source.baseUrl)}/` });
    return parseThemesiaDetail(html, mangaId, source.baseUrl);
  },

  async chapters(source, mangaId) {
    const html = await getText(fromSiteId(mangaId, source.baseUrl), { referer: `${originOf(source.baseUrl)}/` });
    return parseThemesiaChapters(html, source.baseUrl);
  },

  async pages(source, chapterId) {
    const html = await getText(fromSiteId(chapterId, source.baseUrl), { referer: `${originOf(source.baseUrl)}/` });
    return parseThemesiaPages(html, source.baseUrl);
  },
};
