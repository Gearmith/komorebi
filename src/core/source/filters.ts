/** What the list of the source can be narrowed by. The site offers it for browsing, not for searching by name. */
export interface BrowseFilter {
  /** Id of one of {@link GENRES}. */
  genre?: string;
  status?: SeriesStatus;
}

export const SERIES_STATUSES = ["ongoing", "finished"] as const;
export type SeriesStatus = (typeof SERIES_STATUSES)[number];

/** Genres of MangaOni with the id and the name the site gives them (2026-12-23), by name. */
export const GENRES: readonly { id: string; name: string }[] = [
  { id: "3", name: "Acción" },
  { id: "35", name: "Artes Marciales" },
  { id: "7", name: "Aventura" },
  { id: "31", name: "Ciencia ficción" },
  { id: "1", name: "Comedia" },
  { id: "37", name: "Demonios" },
  { id: "10", name: "Deportes" },
  { id: "2", name: "Drama" },
  { id: "6", name: "Ecchi" },
  { id: "42", name: "Eroge" },
  { id: "4", name: "Escolar" },
  { id: "12", name: "Fantasía" },
  { id: "20", name: "Ficción" },
  { id: "14", name: "Gore" },
  { id: "21", name: "Harem" },
  { id: "27", name: "Histórico" },
  { id: "36", name: "Horror" },
  { id: "43", name: "Isekai" },
  { id: "33", name: "Josei" },
  { id: "34", name: "Magia" },
  { id: "13", name: "Mecha" },
  { id: "41", name: "Militar" },
  { id: "17", name: "Misterio" },
  { id: "30", name: "Músical" },
  { id: "11", name: "Psicológico" },
  { id: "39", name: "Recuentos de la vida" },
  { id: "5", name: "Romance" },
  { id: "19", name: "Seinen" },
  { id: "9", name: "Shōjo" },
  { id: "32", name: "Shōjo-ai" },
  { id: "8", name: "Shōnen" },
  { id: "40", name: "Shōnen ai" },
  { id: "18", name: "Sobrenatural" },
  { id: "38", name: "Supervivencia" },
  { id: "25", name: "Webtoon" },
  { id: "15", name: "Yaoi" },
  { id: "16", name: "Yuri" },
];

/** Reads a filter from an address, leaving out what the source does not offer. */
export function parseFilter(params: URLSearchParams): BrowseFilter {
  const genre = GENRES.find(({ id }) => id === params.get("genre"))?.id;
  const status = SERIES_STATUSES.find((option) => option === params.get("status"));
  return { ...(genre && { genre }), ...(status && { status }) };
}
