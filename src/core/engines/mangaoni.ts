import * as cheerio from "cheerio";
import { GENRES, type BrowseFilter, type SeriesStatus } from "../source/filters";
import { chapterNumber, cleanText, fromSiteId, imageUrl, originOf, toSiteId, trimBase } from "./html";
import { getText } from "./http";
import type { BrowseKind, Chapter, MangaDetail, MangaList, SourceContext, SourceEngine } from "./types";
import { SourceError } from "./types";

/*
 * MangaOni (manga-oni.com), a Spanish aggregator. Everything is plain HTML:
 *
 *   list      GET /directorio?filtro=visitas|id&orden=desc&p=N
 *   search    GET /buscar?q=text&p=N
 *   manga     GET /manga/<slug>/                       (details and every chapter)
 *   pages     GET /lector/<slug>/<chapter>/            (list in a `unicap` script variable)
 *
 * Ids are paths relative to the site. Class names in the pages are generated
 * and change, so selectors rely on ids and `itemprop` attributes instead.
 */

const LIST_LINK = '#article-div a[itemprop="url"][href*="/manga/"]';
const CHAPTER_LINK = '#c_list a[href*="/lector/"]';
const PAGE_LIST = /var\s+unicap\s*=\s*'([^']+)'/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/** `page` is the page that was requested; the pager tells whether one follows it. */
export function parseMangaoniList(html: string, baseUrl: string, page: number): MangaList {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const items = $(LIST_LINK)
    .toArray()
    .map((element) => {
      const cover = $(element).find('img[itemprop="image"], img').first();
      return {
        id: toSiteId($(element).attr("href"), baseUrl),
        title: cleanText(cover.attr("alt") ?? $(element).text()),
        coverUrl: imageUrl(cover, baseUrl),
      };
    })
    .filter((item) => item.id && item.title && !seen.has(item.id) && seen.add(item.id));

  const next = String(page + 1);
  const hasNextPage = $('a[href*="/directorio"], a[href*="/buscar"]')
    .toArray()
    .some((link) => {
      try {
        return new URL($(link).attr("href") ?? "", baseUrl).searchParams.get("p") === next;
      } catch {
        return false;
      }
    });
  return { items, hasNextPage: items.length > 0 && hasNextPage };
}

export function parseMangaoniDetail(html: string, mangaId: string, baseUrl: string): MangaDetail {
  const $ = cheerio.load(html);
  const title = cleanText($("h1.post-title").first().text());
  if (!title) throw new SourceError("not-found", "Manga not found on the source");

  const synopsis = $("#sinopsis").first().clone();
  synopsis.children("h3").remove();

  // The author is a bare text node after its label: "<strong>Autor:</strong> Eiichirō Oda <br>".
  const authorLabel = $("#info-i strong")
    .toArray()
    .find((label) => /^autor/i.test(cleanText($(label).text())));
  const authorNode = authorLabel?.nextSibling;

  return {
    id: mangaId,
    title,
    coverUrl: imageUrl($('img[src*="/cover."], img[data-src*="/cover."]').first(), baseUrl) || ($('meta[property="og:image"]').attr("content") ?? ""),
    description: cleanText(synopsis.text()),
    // The status badge changes id with its value ("desarrollo", "finalizado"); the ranking shares its class.
    status: cleanText($("#info-i .estado").not("#ranking").last().text()),
    author: authorNode?.type === "text" ? cleanText(authorNode.data) : "",
    genres: $("#categ a")
      .toArray()
      .map((genre) => cleanText($(genre).text()))
      .filter(Boolean),
    url: fromSiteId(mangaId, baseUrl),
  };
}

/** Chapters as the site lists them: newest first. */
export function parseMangaoniChapters(html: string, baseUrl: string): Chapter[] {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  return $(CHAPTER_LINK)
    .toArray()
    .map((element) => {
      const link = $(element);
      const meta = link.find(".timeago").first();
      const name = cleanText(link.find("h3").first().text() || link.text());
      const listedNumber = Number.parseFloat(meta.attr("data-num") ?? "");
      const date = meta.attr("datetime") ?? "";
      return {
        id: toSiteId(link.attr("href"), baseUrl),
        name,
        number: Number.isFinite(listedNumber) ? listedNumber : chapterNumber(name),
        scanlator: cleanText(meta.attr("data-user") ?? ""),
        date: ISO_DATE.test(date) ? date.slice(0, 10) : "",
      };
    })
    .filter((chapter) => chapter.id && chapter.name && !seen.has(chapter.id) && seen.add(chapter.id));
}

/**
 * Page images of a chapter. The reader page carries them in a script
 * variable: base64 of `<directory>||<JSON array of file names>||`.
 */
export function parseMangaoniPages(html: string): string[] {
  const encoded = html.match(PAGE_LIST)?.[1];
  if (!encoded) throw new SourceError("parse", "The chapter page does not list its pages");

  const [directory, names] = Buffer.from(encoded, "base64").toString("utf8").split("||");
  let files: unknown;
  try {
    files = JSON.parse(names ?? "");
  } catch {
    files = null;
  }
  if (!/^https?:\/\//i.test(directory) || !Array.isArray(files)) {
    throw new SourceError("parse", "The chapter page lists its pages in an unknown form");
  }
  try {
    return files.filter((file): file is string => typeof file === "string" && file.length > 0).map((file) => new URL(file, directory).href);
  } catch {
    throw new SourceError("parse", "The chapter page lists a page with an invalid address");
  }
}

export function mangaoniSearchUrl(source: SourceContext, text: string, page: number): string {
  return `${originOf(source.baseUrl)}/buscar?${new URLSearchParams({ q: text, p: String(page) })}`;
}

const STATUS_IDS: Record<SeriesStatus, string> = { ongoing: "1", finished: "0" };

export function mangaoniDirectoryUrl(source: SourceContext, kind: BrowseKind, page: number, { genre, status }: BrowseFilter = {}): string {
  const query = new URLSearchParams({
    // `false` stands for any.
    genero: GENRES.some(({ id }) => id === genre) ? genre! : "false",
    estado: status ? STATUS_IDS[status] : "false",
    // `visitas` orders by readers; `id` by when the manga was added.
    filtro: kind === "popular" ? "visitas" : "id",
    tipo: "false",
    adulto: "false",
    orden: "desc",
    p: String(page),
  });
  return `${trimBase(originOf(source.baseUrl))}/directorio?${query}`;
}

/** MangaOni engine. */
export const mangaoniEngine: SourceEngine = {
  imageReferer: (source) => `${originOf(source.baseUrl)}/`,

  async browse(source, kind, page, filter) {
    return parseMangaoniList(await getText(mangaoniDirectoryUrl(source, kind, page, filter)), source.baseUrl, page);
  },

  async search(source, text, page) {
    return parseMangaoniList(await getText(mangaoniSearchUrl(source, text, page)), source.baseUrl, page);
  },

  async manga(source, mangaId) {
    return parseMangaoniDetail(await getText(fromSiteId(mangaId, source.baseUrl)), mangaId, source.baseUrl);
  },

  async chapters(source, mangaId) {
    return parseMangaoniChapters(await getText(fromSiteId(mangaId, source.baseUrl)), source.baseUrl);
  },

  async pages(source, chapterId) {
    return parseMangaoniPages(await getText(fromSiteId(chapterId, source.baseUrl), { referer: `${originOf(source.baseUrl)}/` }));
  },
};
