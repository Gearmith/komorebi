"use client";

import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWRInfinite from "swr/infinite";
import { SearchX } from "lucide-react";
import { MangaCard, MangaGrid, MangaGridSkeleton, MangaRow, SectionHeading, Shelf, ShelfSkeleton } from "@/components/manga/MangaList";
import { SheetPage } from "@/components/shell/SheetPage";
import { Button } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/Feedback";
import { SearchField, SelectField } from "@/components/ui/Fields";
import type { BrowseKind } from "@/core/engines/types";
import { isFavorite } from "@/core/library/library";
import type { LibraryManga } from "@/core/library/types";
import { GENRES, parseFilter, type BrowseFilter } from "@/core/source/filters";
import { SOURCE } from "@/core/source/source";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaListResponse } from "@/lib/api";
import { apiGetAndStore, useStoredAnswer, useStoredApi } from "@/lib/stored-responses";

const TITLE = "Buscar";
const POPULAR_LIMIT = 12;

/**
 * Browse and search the source. The query and the list live in the
 * URL, so going back from a manga returns to the same results.
 */
export function DiscoverView() {
  const params = useSearchParams();
  const router = useRouter();
  const ready = useLibraryReady();

  if (!ready) {
    return (
      <SheetPage title={TITLE}>
        <div className="mt-5">
          <MangaGridSkeleton />
        </div>
      </SheetPage>
    );
  }
  const query = params.get("q") ?? "";
  const filter = parseFilter(params);
  const genre = GENRES.find(({ id }) => id === filter.genre);
  const filtered = Boolean(filter.genre || filter.status);
  const allPopular = !query && !filtered && params.get("kind") === "popular";

  const navigate = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`/discover?${next}`, { scroll: false });
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    // Puts the phone keyboard away, which covers the results.
    (document.activeElement as HTMLElement | null)?.blur();
    // The site searches by name in every genre.
    navigate({ q: String(new FormData(form).get("q") ?? "").trim(), genre: "", status: "" });
  };

  return (
    <SheetPage title={TITLE}>
      <form role="search" onSubmit={onSearch} className="mt-3">
        <SearchField
          key={query}
          name="q"
          label="Buscar manga por nombre"
          placeholder="Nombre del manga"
          defaultValue={query}
          autoComplete="off"
          // The button of the field that empties it also leaves the results.
          onInput={(event) => {
            if (query && event.currentTarget.value === "") navigate({ q: "" });
          }}
        />
        <button type="submit" className="sr-only">
          Buscar
        </button>
      </form>

      {!query && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <SelectField label="Género" hideLabel value={filter.genre ?? ""} onChange={(event) => navigate({ genre: event.target.value, kind: "" })}>
            <option value="">Género</option>
            {GENRES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Estado" hideLabel value={filter.status ?? ""} onChange={(event) => navigate({ status: event.target.value, kind: "" })}>
            <option value="">Estado</option>
            <option value="ongoing">En desarrollo</option>
            <option value="finished">Completos</option>
          </SelectField>
        </div>
      )}

      {query || filtered || allPopular ? (
        <section aria-labelledby="results-heading" className="mt-5">
          <SectionHeading
            id="results-heading"
            action={
              <Button size="sm" variant="ghost" className="-mr-4" onClick={() => navigate({ q: "", kind: "", genre: "", status: "" })}>
                {query ? "Borrar" : filtered ? "Quitar filtros" : "Ver menos"}
              </Button>
            }
          >
            {query ? "Resultados" : (genre?.name ?? "Populares")}
          </SectionHeading>
          <div className="mt-2">
            <SourceResults key={JSON.stringify([query, filter])} query={query} filter={filter} kind="popular" layout={query ? "rows" : "grid"} />
          </div>
        </section>
      ) : (
        <>
          <Popular onShowAll={() => navigate({ kind: "popular" })} />
          <section aria-labelledby="latest-heading" className="mt-3">
            <SectionHeading id="latest-heading">Recientes</SectionHeading>
            <div className="mt-2">
              <SourceResults query="" kind="latest" layout="rows" />
            </div>
          </section>
        </>
      )}
    </SheetPage>
  );
}

function toManga(item: MangaListResponse["items"][number], imageReferer: string): LibraryManga {
  return { sourceKey: SOURCE.key, mangaId: item.id, title: item.title, coverUrl: item.coverUrl, imageReferer };
}

/** The most read. The list below reports the failure of a source that does not answer. */
function Popular({ onShowAll }: { onShowAll: () => void }) {
  const { data, error } = useStoredApi<MangaListResponse>(sourceUrl("browse", { kind: "popular", page: 1 }));
  if (error || data?.items.length === 0) return null;
  return (
    <section aria-labelledby="popular-heading" className="mt-5">
      <SectionHeading
        id="popular-heading"
        action={
          <Button size="sm" variant="ghost" className="-mr-4" onClick={onShowAll}>
            Ver todos
          </Button>
        }
      >
        Populares
      </SectionHeading>
      {data ? (
        <Shelf label="Populares">
          {data.items.slice(0, POPULAR_LIMIT).map((item) => (
            <li key={item.id} className="w-33 shrink-0 snap-start">
              <MangaCard manga={toManga(item, data.imageReferer)} />
            </li>
          ))}
        </Shelf>
      ) : (
        <ShelfSkeleton />
      )}
    </section>
  );
}

interface SourceResultsProps {
  query: string;
  filter?: BrowseFilter;
  kind: BrowseKind;
  layout: "rows" | "grid";
}

function SourceResults({ query, filter, kind, layout }: SourceResultsProps) {
  const library = useLibrary();
  const pageUrl = (page: number) =>
    query ? sourceUrl("search", { q: query, page }) : sourceUrl("browse", { kind, page, ...filter });
  const stored = useStoredAnswer<MangaListResponse>(pageUrl(1));
  const { data, error, isLoading, isValidating, size, setSize, mutate } = useSWRInfinite<MangaListResponse>(
    (index, previous: MangaListResponse | null) => {
      if (previous && !previous.hasNextPage) return null;
      return pageUrl(index + 1);
    },
    apiGetAndStore,
    { revalidateOnFocus: false, revalidateFirstPage: false, shouldRetryOnError: false },
  );

  if (isLoading && !stored) return <MangaGridSkeleton />;

  const pages = data ?? (stored ? [stored] : []);
  const seen = new Set<string>();
  const items = pages
    .flatMap((page) => page.items.map((item) => toManga(item, page.imageReferer)))
    .filter(({ mangaId }) => !seen.has(mangaId) && seen.add(mangaId));
  const retry = <Button size="sm" onClick={() => mutate()}>Reintentar</Button>;

  if (error && items.length === 0) {
    return (
      <Notice tone="danger" title={`No se pudo cargar ${SOURCE.name}`} action={retry}>
        {describeError(error)}
      </Notice>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState icon={<SearchX className="size-10" strokeWidth={1.6} />} title="Sin resultados">
        {query ? "Prueba con otro título o revisa cómo está escrito." : filter ? "No hay mangas con estos filtros." : `${SOURCE.name} no devolvió mangas.`}
      </EmptyState>
    );
  }

  const hasNextPage = pages.at(-1)?.hasNextPage ?? false;
  return (
    <>
      {layout === "grid" ? (
        <MangaGrid label="Mangas">
          {items.map((manga) => (
            <li key={manga.mangaId}>
              <MangaCard manga={manga} tag={isFavorite(library, manga) ? "Favorito" : undefined} />
            </li>
          ))}
        </MangaGrid>
      ) : (
        <ul aria-label={query ? `Resultados de ${query}` : "Mangas"}>
          {items.map((manga) => (
            <MangaRow key={manga.mangaId} manga={manga}>
              {isFavorite(library, manga) && <p className="mt-0.5 text-[0.8125rem] leading-4.5 text-ink-muted">En favoritos</p>}
            </MangaRow>
          ))}
        </ul>
      )}

      {error && (
        <Notice tone="danger" className="mt-6" action={retry}>
          {describeError(error)}
        </Notice>
      )}
      {hasNextPage && !error && (
        <div className="mt-8 flex justify-center">
          <Button loading={isValidating} onClick={() => setSize(size + 1)}>
            Cargar más
          </Button>
        </div>
      )}
    </>
  );
}
