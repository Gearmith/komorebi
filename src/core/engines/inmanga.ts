import * as cheerio from "cheerio";
import { cleanText } from "./html";
import { getText } from "./http";
import type { BrowseKind, Chapter, MangaDetail, MangaList, SourceEngine } from "./types";
import { SourceError } from "./types";

/*
 * InManga (inmanga.com, Spanish). Endpoints follow the Keiyoushi extension
 * and were verified live on 2026-12-16:
 *   list     POST /manga/getMangasConsultResult (form filters) → HTML cards
 *   detail   GET  /ver/manga/<slug>/<guid>   (the slug is required)
 *   chapters GET  /chapter/getall?mangaIdentification=<guid> → JSON inside JSON
 *   pages    GET  /chapter/chapterIndexControls?identification=<chapterGuid>
 * Manga ids are "<slug>__<guid>"; chapter ids are the chapter guid.
 */

const SITE = "https://inmanga.com";
const IMAGE_CDN = "https://cdn1.intomanga.com";
const PAGE_SIZE = 24;
const SORT_BY: Record<BrowseKind | "search", string> = { popular: "1", latest: "3", search: "1" };
const ID_SEPARATOR = "__";

interface InmangaChapter {
  Number?: number;
  FriendlyChapterNumber?: string;
  Identification?: string;
  RegistrationDate?: string;
}

export function parseInmangaList(html: string, pageSize: number): MangaList {
  const $ = cheerio.load(html);
  const items = $('a[href^="/ver/manga/"]')
    .toArray()
    .map((element) => {
      const anchor = $(element);
      const segments = (anchor.attr("href") ?? "").split("/").filter(Boolean);
      const image = anchor.find("img").first();
      return {
        id: segments.slice(-2).join(ID_SEPARATOR),
        title: cleanText(anchor.find("h4").first().text()),
        coverUrl: image.attr("data-src") ?? image.attr("src") ?? "",
      };
    })
    .filter((item) => item.title && item.id.includes(ID_SEPARATOR));
  return { items, hasNextPage: items.length >= pageSize };
}

export function parseInmangaDetail(html: string, mangaId: string): MangaDetail {
  const $ = cheerio.load(html);
  const title = cleanText($("h1").first().text());
  if (!title) throw new SourceError("not-found", "InManga: manga not found");

  // The synopsis is the longest panel body; the others hold widgets.
  const description = $(".panel-body")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .reduce((longest, text) => (text.length > longest.length ? text : longest), "");

  const covers = $("img")
    .toArray()
    .map((element) => $(element).attr("src") ?? "")
    .filter((src) => src.includes("intomanga.com/i/m/"));

  const pageText = $.root().text();
  const status = pageText.includes("En emisión") ? "En emisión" : pageText.includes("Finalizado") ? "Finalizado" : "";
  const [slug, guid] = splitMangaId(mangaId);

  return {
    id: mangaId,
    title,
    coverUrl: covers.find((src) => src.includes("/t/o/")) ?? covers[0] ?? "",
    description: description.length > 20 ? description : "",
    status,
    author: "",
    genres: [],
    url: `${SITE}/ver/manga/${slug}/${guid}`,
  };
}

export function parseInmangaChapters(body: string): Chapter[] {
  let result: InmangaChapter[];
  try {
    const inner = JSON.parse((JSON.parse(body) as { data: string }).data) as { success?: boolean; result?: InmangaChapter[] };
    if (!inner.success) throw new Error("unsuccessful");
    result = inner.result ?? [];
  } catch {
    throw new SourceError("parse", "InManga returned an unexpected chapter list");
  }

  return result
    .filter((chapter) => chapter.Identification)
    .sort((a, b) => (b.Number ?? 0) - (a.Number ?? 0))
    .map((chapter) => ({
      id: chapter.Identification as string,
      name: `Capítulo ${chapter.FriendlyChapterNumber || chapter.Number || ""}`.trim(),
      number: chapter.Number ?? null,
      scanlator: "",
      date: (chapter.RegistrationDate ?? "").slice(0, 10),
    }));
}

export function parseInmangaPages(html: string): string[] {
  const $ = cheerio.load(html);
  const mangaGuid = $("#MangaIdentification").attr("value");
  const chapterGuid = $("#ChapterIdentification").attr("value");
  const pageIds = $("img.ImageContainer")
    .toArray()
    .map((element) => $(element).attr("id"))
    .filter((id): id is string => Boolean(id));
  if (!mangaGuid || !chapterGuid || pageIds.length === 0) {
    throw new SourceError("parse", "InManga returned no pages for this chapter");
  }
  return pageIds.map((pageId) => `${IMAGE_CDN}/i/m/${mangaGuid}/c/${chapterGuid}/o/${pageId}.jpg`);
}

function splitMangaId(mangaId: string): [slug: string, guid: string] {
  const separator = mangaId.lastIndexOf(ID_SEPARATOR);
  if (separator < 0) return ["manga", mangaId];
  return [mangaId.slice(0, separator), mangaId.slice(separator + ID_SEPARATOR.length)];
}

async function list(query: string, sortBy: string, page: number): Promise<MangaList> {
  const form = new URLSearchParams({
    "filter[generes][]": "-1",
    "filter[queryString]": query.trim(),
    "filter[skip]": String((page - 1) * PAGE_SIZE),
    "filter[take]": String(PAGE_SIZE),
    "filter[sortby]": sortBy,
    "filter[broadcastStatus]": "0",
    "filter[onlyFavorites]": "false",
    d: "",
  });
  const html = await getText(`${SITE}/manga/getMangasConsultResult`, {
    method: "POST",
    body: form.toString(),
    referer: `${SITE}/`,
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" },
  });
  return parseInmangaList(html, PAGE_SIZE);
}

export const inmangaEngine: SourceEngine = {
  id: "inmanga",

  imageReferer: () => `${SITE}/`,

  browse: (_source, kind, page) => list("", SORT_BY[kind], page),

  search: (_source, query, page) => list(query, SORT_BY.search, page),

  async manga(_source, mangaId) {
    const [slug, guid] = splitMangaId(mangaId);
    const html = await getText(`${SITE}/ver/manga/${encodeURIComponent(slug)}/${encodeURIComponent(guid)}`, {
      referer: `${SITE}/`,
    });
    return parseInmangaDetail(html, mangaId);
  },

  async chapters(_source, mangaId) {
    const [, guid] = splitMangaId(mangaId);
    const body = await getText(`${SITE}/chapter/getall?mangaIdentification=${encodeURIComponent(guid)}`, {
      referer: `${SITE}/`,
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    return parseInmangaChapters(body);
  },

  async pages(_source, chapterId) {
    const html = await getText(`${SITE}/chapter/chapterIndexControls?identification=${encodeURIComponent(chapterId)}`, {
      referer: `${SITE}/`,
    });
    return parseInmangaPages(html);
  },
};
