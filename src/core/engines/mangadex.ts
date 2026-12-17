import { APP_USER_AGENT, getJson } from "./http";
import type { BrowseKind, Chapter, MangaDetail, MangaList, MangaSummary, SourceContext, SourceEngine } from "./types";
import { SourceError } from "./types";

const API = "https://api.mangadex.org";
const UPLOADS = "https://uploads.mangadex.org";
const SITE = "https://mangadex.org";
const PAGE_SIZE = 24;
const FEED_PAGE_SIZE = 500;
const MAX_FEED_PAGES = 10;
const CONTENT_RATINGS = ["safe", "suggestive", "erotica"];

/** Keiyoushi language codes that differ from the MangaDex API codes. */
const LANGUAGE_CODES: Record<string, string> = {
  "es-419": "es-la",
  "pt-BR": "pt-br",
  "zh-Hans": "zh",
  "zh-Hant": "zh-hk",
  fil: "tl",
};

type Localized = Record<string, string>;

interface Relationship {
  type: string;
  attributes?: { name?: string; fileName?: string };
}

interface MangaEntity {
  id: string;
  attributes: {
    title: Localized;
    altTitles?: Localized[];
    description?: Localized;
    status?: string;
    tags?: { attributes: { name: Localized } }[];
  };
  relationships?: Relationship[];
}

interface MangaListResponse {
  data: MangaEntity[];
  limit: number;
  offset: number;
  total: number;
}

interface ChapterEntity {
  id: string;
  attributes: {
    volume: string | null;
    chapter: string | null;
    title: string | null;
    publishAt: string;
    pages: number;
    externalUrl: string | null;
  };
  relationships?: Relationship[];
}

interface ChapterFeedResponse {
  data: ChapterEntity[];
  total?: number;
}

interface AtHomeResponse {
  baseUrl: string;
  chapter: { hash: string; data: string[] };
}

export function mangadexLanguage(lang: string): string {
  return LANGUAGE_CODES[lang] ?? lang.toLowerCase();
}

export function parseMangadexList(response: MangaListResponse, lang: string): MangaList {
  return {
    items: response.data.map((manga) => toSummary(manga, lang)),
    hasNextPage: response.offset + response.limit < response.total,
  };
}

export function parseMangadexDetail(response: { data: MangaEntity }, lang: string): MangaDetail {
  const manga = response.data;
  const { attributes } = manga;
  const status = attributes.status ?? "";
  return {
    ...toSummary(manga, lang),
    description: pickLocalized(attributes.description ?? {}, lang),
    status: status.charAt(0).toUpperCase() + status.slice(1),
    author: manga.relationships?.find((rel) => rel.type === "author")?.attributes?.name ?? "",
    genres: (attributes.tags ?? []).map((tag) => pickLocalized(tag.attributes.name, "en")).filter(Boolean),
    url: `${SITE}/title/${manga.id}`,
  };
}

/** Maps a chapter feed, dropping chapters that are only links to another site. */
export function parseMangadexChapters(response: ChapterFeedResponse): Chapter[] {
  return response.data
    .filter((chapter) => !chapter.attributes.externalUrl)
    .map((chapter) => {
      const { volume, chapter: number, title, publishAt } = chapter.attributes;
      const label = [volume && `Vol. ${volume}`, number && `Ch. ${number}`].filter(Boolean).join(" ");
      return {
        id: chapter.id,
        name: [label, title].filter(Boolean).join(" - ") || "Oneshot",
        number: number ? Number.parseFloat(number) : null,
        scanlator: chapter.relationships?.find((rel) => rel.type === "scanlation_group")?.attributes?.name ?? "",
        date: publishAt.slice(0, 10),
      };
    });
}

export function parseMangadexPages(response: AtHomeResponse): string[] {
  const { baseUrl, chapter } = response;
  if (!chapter?.data?.length) throw new SourceError("parse", "MangaDex returned no pages for this chapter");
  return chapter.data.map((file) => `${baseUrl}/data/${chapter.hash}/${file}`);
}

function toSummary(manga: MangaEntity, lang: string): MangaSummary {
  const coverFile = manga.relationships?.find((rel) => rel.type === "cover_art")?.attributes?.fileName;
  return {
    id: manga.id,
    title: pickTitle(manga, lang),
    coverUrl: coverFile ? `${UPLOADS}/covers/${manga.id}/${coverFile}.512.jpg` : "",
  };
}

function pickTitle(manga: MangaEntity, lang: string): string {
  const { title, altTitles = [] } = manga.attributes;
  const baseLang = lang.split("-")[0];
  const localizedAlt = altTitles.find((alt) => alt[lang] ?? alt[baseLang]);
  return (
    title[lang] ?? title[baseLang] ?? localizedAlt?.[lang] ?? localizedAlt?.[baseLang] ?? title.en ?? Object.values(title)[0] ?? "Untitled"
  );
}

function pickLocalized(text: Localized, lang: string): string {
  return text[lang] ?? text[lang.split("-")[0]] ?? text.en ?? Object.values(text)[0] ?? "";
}

function api<T>(path: string): Promise<T> {
  return getJson<T>(`${API}${path}`, { headers: { "User-Agent": APP_USER_AGENT } });
}

/** Language of the catalog entry that reads MangaDex in every language. */
const ALL_LANGUAGES = "all";

/** Query shared by the manga lists. `lang` is a MangaDex language code. */
export function mangadexListQuery(lang: string, page: number): URLSearchParams {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((page - 1) * PAGE_SIZE) });
  query.append("includes[]", "cover_art");
  // The API has no "all" value: no filter means every language.
  if (lang !== ALL_LANGUAGES) query.append("availableTranslatedLanguage[]", lang);
  query.append("hasAvailableChapters", "true");
  for (const rating of CONTENT_RATINGS) query.append("contentRating[]", rating);
  return query;
}

/** Query for one page of a manga's chapter feed. `feedPage` starts at 0. */
export function mangadexFeedQuery(lang: string, feedPage: number): URLSearchParams {
  const query = new URLSearchParams({ limit: String(FEED_PAGE_SIZE), offset: String(feedPage * FEED_PAGE_SIZE) });
  if (lang !== ALL_LANGUAGES) query.append("translatedLanguage[]", lang);
  query.append("order[volume]", "desc");
  query.append("order[chapter]", "desc");
  query.append("includes[]", "scanlation_group");
  for (const rating of [...CONTENT_RATINGS, "pornographic"]) query.append("contentRating[]", rating);
  return query;
}

/** MangaDex engine, backed by the public MangaDex API. */
export const mangadexEngine: SourceEngine = {
  id: "mangadex",

  imageReferer: () => `${SITE}/`,

  async browse(source: SourceContext, kind: BrowseKind, page: number) {
    const lang = mangadexLanguage(source.lang);
    const query = mangadexListQuery(lang, page);
    query.append(kind === "popular" ? "order[followedCount]" : "order[latestUploadedChapter]", "desc");
    return parseMangadexList(await api<MangaListResponse>(`/manga?${query}`), lang);
  },

  async search(source, text, page) {
    const lang = mangadexLanguage(source.lang);
    const query = mangadexListQuery(lang, page);
    query.append("title", text);
    query.append("order[relevance]", "desc");
    return parseMangadexList(await api<MangaListResponse>(`/manga?${query}`), lang);
  },

  async manga(source, mangaId) {
    const path = `/manga/${encodeURIComponent(mangaId)}?includes[]=cover_art&includes[]=author`;
    return parseMangadexDetail(await api<{ data: MangaEntity }>(path), mangadexLanguage(source.lang));
  },

  async chapters(source, mangaId) {
    const chapters: Chapter[] = [];
    for (let page = 0; page < MAX_FEED_PAGES; page++) {
      const query = mangadexFeedQuery(mangadexLanguage(source.lang), page);
      const feed = await api<ChapterFeedResponse>(`/manga/${encodeURIComponent(mangaId)}/feed?${query}`);
      chapters.push(...parseMangadexChapters(feed));
      if ((page + 1) * FEED_PAGE_SIZE >= (feed.total ?? 0)) break;
    }
    return chapters;
  },

  async pages(_source, chapterId) {
    return parseMangadexPages(await api<AtHomeResponse>(`/at-home/server/${encodeURIComponent(chapterId)}`));
  },
};
