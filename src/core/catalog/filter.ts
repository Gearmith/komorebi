import type { CatalogSource } from "./types";

export interface CatalogFilter {
  /** Language to list; `null` lists every language. */
  language: string | null;
  /** Text looked for in the name and the address of a source. */
  query: string;
}

/**
 * Sources of a catalog to show, sorted by name.
 *
 * The language narrows the list only while nothing is searched. A search
 * looks in every language, because a reader who types a name wants that
 * source wherever it is listed. Names that start with the search come first,
 * then the chosen language.
 */
export function filterCatalog(sources: CatalogSource[], { language, query }: CatalogFilter): CatalogSource[] {
  const needle = query.trim().toLowerCase();
  const inLanguage = (source: CatalogSource) => language === null || source.lang === language;
  const byName = (a: CatalogSource, b: CatalogSource) => a.name.localeCompare(b.name);

  if (!needle) return sources.filter(inLanguage).sort(byName);

  // Lower rank sorts first.
  const rank = (source: CatalogSource) => (source.name.toLowerCase().startsWith(needle) ? 0 : 2) + (inLanguage(source) ? 0 : 1);
  return sources
    .filter((source) => source.name.toLowerCase().includes(needle) || source.baseUrl.toLowerCase().includes(needle))
    .sort((a, b) => rank(a) - rank(b) || byName(a, b));
}
