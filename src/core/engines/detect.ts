import { getText } from "./http";
import { getEngine } from "./registry";
import type { EngineId, SourceContext } from "./types";
import { SourceError } from "./types";

/** Why a source cannot be read, when no engine works for it. */
export type IncompatibleReason = "unsupported" | "blocked" | "unreachable";

export type Compatibility = { engine: EngineId; reason: null } | { engine: null; reason: IncompatibleReason };

const KNOWN_HOSTS: Record<string, EngineId> = {
  "mangadex.org": "mangadex",
  "inmanga.com": "inmanga",
};

const MADARA_MARKERS = /wp-content\/themes\/madara|wp-manga-|madara-js|manga_get_chapters/i;
const THEMESIA_MARKERS = /themesia|wp-content\/themes\/(mangareader|mangastream)|ts-breadcrumb|class="listupd"|ts_reader/i;
/** How many manga the compatibility check tries before giving up. */
const SAMPLE_SIZE = 3;
/** Blogger templates imitate MangaThemesia markup but work differently. */
const BLOGGER_HOST = /\.blogspot\.[a-z.]+$/i;

/** Engine for sites that have a dedicated implementation, by host name. */
export function engineForKnownHost(baseUrl: string): EngineId | null {
  try {
    const host = new URL(baseUrl).hostname.replace(/^www\./, "");
    return KNOWN_HOSTS[host] ?? null;
  } catch {
    return null;
  }
}

/** Engine for a site family, recognised from the markup of its home page. */
export function engineFromHtml(html: string, baseUrl: string): EngineId | null {
  if (MADARA_MARKERS.test(html)) return "madara";
  if (THEMESIA_MARKERS.test(html)) {
    const host = new URL(baseUrl).hostname;
    return BLOGGER_HOST.test(host) ? null : "mangathemesia";
  }
  return null;
}

/**
 * Finds the engine able to read a source. A site is only reported as
 * compatible after the engine lists manga, lists chapters and reads the
 * pages of one chapter, so the answer reflects what the reader will get.
 */
export async function detectEngine(source: SourceContext): Promise<Compatibility> {
  try {
    const candidate = engineForKnownHost(source.baseUrl) ?? engineFromHtml(await getText(source.baseUrl), source.baseUrl);
    if (!candidate) return { engine: null, reason: "unsupported" };
    const canRead = await canReadAChapter(candidate, source);
    return canRead ? { engine: candidate, reason: null } : { engine: null, reason: "unsupported" };
  } catch (error) {
    if (error instanceof SourceError && error.kind === "blocked") return { engine: null, reason: "blocked" };
    if (error instanceof SourceError && (error.kind === "parse" || error.kind === "not-found")) {
      return { engine: null, reason: "unsupported" };
    }
    return { engine: null, reason: "unreachable" };
  }
}

/** Reads one chapter end to end, trying a few manga in case one is empty. */
async function canReadAChapter(engineId: EngineId, source: SourceContext): Promise<boolean> {
  const engine = getEngine(engineId);
  const list = await engine.browse(source, "popular", 1);
  for (const manga of list.items.slice(0, SAMPLE_SIZE)) {
    try {
      const chapters = await engine.chapters(source, manga.id);
      if (chapters.length === 0) continue;
      const pages = await engine.pages(source, chapters[0].id);
      if (pages.length > 0) return true;
    } catch (error) {
      // One unreadable manga does not condemn the site; the next one may work.
      if (!(error instanceof SourceError) || error.kind === "blocked") throw error;
    }
  }
  return false;
}
