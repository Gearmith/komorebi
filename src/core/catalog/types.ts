/**
 * Content rating of an extension. Inferred from the live Keiyoushi index
 * (field 7 holds 1, 2 or 3): all-ages sites carry 1, general sites that may
 * include mature titles carry 2, and adult-only sites carry 3.
 */
export type ContentRating = "safe" | "mixed" | "adult";

/** A source as listed by a repository index, flattened with its extension data. */
export interface CatalogSource {
  /** 64-bit source id kept as a decimal string: it does not fit a JS number. */
  id: string;
  name: string;
  lang: string;
  baseUrl: string;
  rating: ContentRating;
  extensionName: string;
  pkg: string;
  iconUrl: string;
  version: string;
}

export interface RepositoryIndex {
  name: string;
  shortName: string;
  website: string;
  iconUrl: string;
  sources: CatalogSource[];
}
