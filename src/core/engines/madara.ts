import * as cheerio from "cheerio";
import { chapterNumber, cleanText, fromSiteId, imageUrl, originOf, toSiteId, trimBase } from "./html";
import { getText } from "./http";
import type { BrowseKind, Chapter, MangaDetail, MangaList, SourceContext, SourceEngine } from "./types";
import { SourceError } from "./types";

/*
 * Madara is a WordPress manga theme shared by hundreds of scanlation sites.
 * Selectors follow the Keiyoushi `madara` multisrc library. Ids are paths
 * relative to the site, so a site may use any directory name for its series.
 */

const LIST_ITEM = "div.c-tabs-item__content, div.page-item-detail, div.manga__item";
const NEXT_PAGE = "div.nav-previous a, a.nextpostslink, a.next.page-numbers";
const CHAPTER_ITEM = "li.wp-manga-chapter";
const PAGE_IMAGE = "div.page-break img, li.blocks-gallery-item img, .reading-content .text-left img";
const AJAX_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

export function parseMadaraList(html: string, baseUrl: string): MangaList {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const items = $(LIST_ITEM)
    .toArray()
    .map((element) => {
      const item = $(element);
      const link = item.find(".post-title a, .manga-name a, h3 a, h5 a").first();
      return {
        id: toSiteId(link.attr("href"), baseUrl),
        title: cleanText(link.text()),
        coverUrl: imageUrl(item.find("img").first(), baseUrl),
      };
    })
    .filter((item) => item.id && item.title && !seen.has(item.id) && seen.add(item.id));
  return { items, hasNextPage: items.length > 0 && $(NEXT_PAGE).length > 0 };
}

export function parseMadaraDetail(html: string, mangaId: string, baseUrl: string): MangaDetail {
  const $ = cheerio.load(html);
  const heading = $("div.post-title h1, div.post-title h3, #manga-title h1").first().clone();
  heading.children("span").remove();
  const title = cleanText(heading.text());
  if (!title) throw new SourceError("not-found", "Manga not found on the source");

  const summary = $("div.description-summary div.summary__content, div.summary__content, div.manga-excerpt").first();
  const paragraphs = summary
    .find("p")
    .toArray()
    .map((paragraph) => cleanText($(paragraph).text()))
    .filter(Boolean);

  return {
    id: mangaId,
    title,
    coverUrl: imageUrl($("div.summary_image img").first(), baseUrl),
    description: paragraphs.length > 0 ? paragraphs.join("\n") : cleanText(summary.text()),
    status: cleanText($("div.post-status div.summary-content").last().text()),
    author: cleanText($("div.author-content").first().text()),
    genres: $("div.genres-content a")
      .toArray()
      .map((genre) => cleanText($(genre).text()))
      .filter(Boolean),
    url: fromSiteId(mangaId, baseUrl),
  };
}

export function parseMadaraChapters(html: string, baseUrl: string): Chapter[] {
  const $ = cheerio.load(html);
  return $(CHAPTER_ITEM)
    .toArray()
    .map((element) => {
      const item = $(element);
      const link = item.find("a[href]").not('[href="#"]').first();
      const name = cleanText(link.text());
      const release = item.find(".chapter-release-date").first();
      return {
        id: toSiteId(link.attr("href"), baseUrl),
        name,
        number: chapterNumber(name),
        scanlator: "",
        date: cleanText(release.text()) || release.find("a[title]").attr("title") || "",
      };
    })
    .filter((chapter) => chapter.id && chapter.name);
}

export function parseMadaraPages(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const pages = $(PAGE_IMAGE)
    .toArray()
    .map((element) => imageUrl($(element), baseUrl))
    .filter(Boolean);
  if (pages.length > 0) return [...new Set(pages)];
  if ($("#chapter-protector-data").length > 0) {
    throw new SourceError("parse", "This chapter is protected by the site and cannot be read here");
  }
  throw new SourceError("parse", "The source returned no pages for this chapter");
}

function listUrl(source: SourceContext, page: number, params: Record<string, string>): string {
  const query = new URLSearchParams({ s: "", post_type: "wp-manga", ...params });
  const pagePath = page > 1 ? `/page/${page}` : "";
  return `${trimBase(source.baseUrl)}${pagePath}/?${query}`;
}

/**
 * Loads the chapter list. Sites render it inline, or through one of two AJAX
 * endpoints depending on the theme version; each is tried in turn.
 */
async function loadChapters(source: SourceContext, mangaId: string): Promise<Chapter[]> {
  const mangaUrl = fromSiteId(mangaId, source.baseUrl);
  const html = await getText(mangaUrl, { referer: `${originOf(source.baseUrl)}/` });
  const inline = parseMadaraChapters(html, source.baseUrl);
  if (inline.length > 0) return inline;

  const post = { method: "POST" as const, referer: mangaUrl, headers: AJAX_HEADERS };
  try {
    const modern = await getText(`${mangaUrl.replace(/\/+$/, "")}/ajax/chapters/`, post);
    const chapters = parseMadaraChapters(modern, source.baseUrl);
    if (chapters.length > 0) return chapters;
  } catch (error) {
    if (!(error instanceof SourceError) || error.kind === "blocked") throw error;
  }

  const $ = cheerio.load(html);
  const postId = $("#manga-chapters-holder").attr("data-id") ?? $("input.rating-post-id").attr("value");
  if (!postId) return [];
  const legacy = await getText(`${trimBase(source.baseUrl)}/wp-admin/admin-ajax.php`, {
    ...post,
    body: new URLSearchParams({ action: "manga_get_chapters", manga: postId }).toString(),
    headers: { ...AJAX_HEADERS, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
  });
  return parseMadaraChapters(legacy, source.baseUrl);
}

export const madaraEngine: SourceEngine = {
  id: "madara",

  imageReferer: (source) => `${originOf(source.baseUrl)}/`,

  async browse(source, kind: BrowseKind, page) {
    const url = listUrl(source, page, { m_orderby: kind === "popular" ? "views" : "latest" });
    return parseMadaraList(await getText(url), source.baseUrl);
  },

  async search(source, query, page) {
    return parseMadaraList(await getText(listUrl(source, page, { s: query })), source.baseUrl);
  },

  async manga(source, mangaId) {
    const html = await getText(fromSiteId(mangaId, source.baseUrl), { referer: `${originOf(source.baseUrl)}/` });
    return parseMadaraDetail(html, mangaId, source.baseUrl);
  },

  chapters: loadChapters,

  async pages(source, chapterId) {
    const url = new URL(fromSiteId(chapterId, source.baseUrl));
    url.searchParams.set("style", "list");
    return parseMadaraPages(await getText(url.href, { referer: `${originOf(source.baseUrl)}/` }), source.baseUrl);
  },
};
