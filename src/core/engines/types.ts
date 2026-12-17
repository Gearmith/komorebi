export const ENGINE_IDS = ["mangadex", "inmanga", "mangaoni", "madara", "mangathemesia"] as const;

/** Identifier of a native source engine. */
export type EngineId = (typeof ENGINE_IDS)[number];

export function isEngineId(value: unknown): value is EngineId {
  return ENGINE_IDS.includes(value as EngineId);
}

/** Why a source cannot be read, when no engine works for it. */
export type IncompatibleReason = "unsupported" | "blocked" | "unreachable";

export type Compatibility = { engine: EngineId; reason: null } | { engine: null; reason: IncompatibleReason };

/** What an engine needs to know about the source it is reading. */
export interface SourceContext {
  baseUrl: string;
  lang: string;
}

export type BrowseKind = "popular" | "latest";

export interface MangaSummary {
  /** Opaque id, meaningful only to the engine that produced it. */
  id: string;
  title: string;
  coverUrl: string;
}

export interface MangaList {
  items: MangaSummary[];
  hasNextPage: boolean;
}

export interface MangaDetail extends MangaSummary {
  description: string;
  status: string;
  author: string;
  genres: string[];
  /** Address of the manga on the source website. */
  url: string;
}

export interface Chapter {
  id: string;
  name: string;
  number: number | null;
  scanlator: string;
  /** Publication date as the source shows it; may be empty. */
  date: string;
}

/**
 * Port every source engine implements. Engines are stateless: the source
 * context travels with each call. List methods return chapters newest first.
 */
export interface SourceEngine {
  readonly id: EngineId;
  /** Referer the image host expects for covers and pages. */
  imageReferer(source: SourceContext): string;
  browse(source: SourceContext, kind: BrowseKind, page: number): Promise<MangaList>;
  search(source: SourceContext, query: string, page: number): Promise<MangaList>;
  manga(source: SourceContext, mangaId: string): Promise<MangaDetail>;
  chapters(source: SourceContext, mangaId: string): Promise<Chapter[]>;
  pages(source: SourceContext, chapterId: string): Promise<string[]>;
}

export type SourceErrorKind = "blocked" | "not-found" | "http" | "network" | "timeout" | "unsafe-url" | "parse";

/** Failure while talking to a source website, classified for the UI. */
export class SourceError extends Error {
  constructor(
    readonly kind: SourceErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "SourceError";
  }
}
