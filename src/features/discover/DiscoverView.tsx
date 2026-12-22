"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWRInfinite from "swr/infinite";
import { Puzzle, SearchX } from "lucide-react";
import { MangaCard, MangaGrid, MangaGridSkeleton, MangaRow, SectionHeading, Shelf, ShelfSkeleton } from "@/components/manga/MangaList";
import { SheetPage } from "@/components/shell/SheetPage";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/Feedback";
import { SearchField, SelectField } from "@/components/ui/Fields";
import type { BrowseKind } from "@/core/engines/types";
import { isFavorite } from "@/core/library/library";
import type { InstalledSource, LibraryManga } from "@/core/library/types";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaListResponse } from "@/lib/api";
import { apiGetAndStore, useStoredAnswer, useStoredApi } from "@/lib/stored-responses";

const TITLE = "Buscar";
const POPULAR_LIMIT = 12;

/**
 * Browse and search one source. The chosen source, query and list live in the
 * URL, so going back from a manga returns to the same results.
 */
export function DiscoverView() {
  const params = useSearchParams();
  const router = useRouter();
  const library = useLibrary();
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
  if (library.sources.length === 0) {
    return (
      <SheetPage title={TITLE}>
        <EmptyState
          icon={<Puzzle className="size-10" strokeWidth={1.6} />}
          title="Aún no hay fuentes"
          action={
            <Link href="/sources" className={buttonClasses("primary", "lg")}>
              Agregar una fuente
            </Link>
          }
        >
          Agrega una fuente para explorar y buscar sus mangas.
        </EmptyState>
      </SheetPage>
    );
  }

  const source = library.sources.find((candidate) => candidate.key === params.get("s")) ?? library.sources[0];
  const query = params.get("q") ?? "";
  const allPopular = !query && params.get("kind") === "popular";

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
    navigate({ q: String(new FormData(form).get("q") ?? "").trim() });
  };

  return (
    <SheetPage title={TITLE}>
      <form role="search" onSubmit={onSearch} className="mt-3">
        <SearchField
          key={`${source.key}:${query}`}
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
      {library.sources.length > 1 && (
        <SelectField label="Fuente" hideLabel value={source.key} onChange={(event) => navigate({ s: event.target.value })} className="mt-3">
          {library.sources.map((option) => (
            <option key={option.key} value={option.key}>
              {option.name} ({option.lang})
            </option>
          ))}
        </SelectField>
      )}

      {query || allPopular ? (
        <section aria-labelledby="results-heading" className="mt-5">
          <SectionHeading
            id="results-heading"
            action={
              <Button size="sm" variant="ghost" className="-mr-4" onClick={() => navigate({ q: "", kind: "" })}>
                {query ? "Borrar" : "Ver menos"}
              </Button>
            }
          >
            {query ? "Resultados" : "Populares"}
          </SectionHeading>
          <div className="mt-2">
            <SourceResults key={`${source.key}:${query}`} source={source} query={query} kind="popular" layout={query ? "rows" : "grid"} />
          </div>
        </section>
      ) : (
        <>
          <Popular key={source.key} source={source} onShowAll={() => navigate({ kind: "popular" })} />
          <section aria-labelledby="latest-heading" className="mt-3">
            <SectionHeading id="latest-heading">Recientes</SectionHeading>
            <div className="mt-2">
              <SourceResults key={source.key} source={source} query="" kind="latest" layout="rows" />
            </div>
          </section>
        </>
      )}
    </SheetPage>
  );
}

function toManga(source: InstalledSource, item: MangaListResponse["items"][number], imageReferer: string): LibraryManga {
  return { sourceKey: source.key, mangaId: item.id, title: item.title, coverUrl: item.coverUrl, imageReferer };
}

/** The most read. The list below reports the failure of a source that does not answer. */
function Popular({ source, onShowAll }: { source: InstalledSource; onShowAll: () => void }) {
  const { data, error } = useStoredApi<MangaListResponse>(sourceUrl("browse", source, { kind: "popular", page: 1 }));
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
              <MangaCard manga={toManga(source, item, data.imageReferer)} />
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
  source: InstalledSource;
  query: string;
  kind: BrowseKind;
  layout: "rows" | "grid";
}

function SourceResults({ source, query, kind, layout }: SourceResultsProps) {
  const library = useLibrary();
  const pageUrl = (page: number) =>
    query ? sourceUrl("search", source, { q: query, page }) : sourceUrl("browse", source, { kind, page });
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
    .flatMap((page) => page.items.map((item) => toManga(source, item, page.imageReferer)))
    .filter(({ mangaId }) => !seen.has(mangaId) && seen.add(mangaId));
  const retry = <Button size="sm" onClick={() => mutate()}>Reintentar</Button>;

  if (error && items.length === 0) {
    return (
      <Notice tone="danger" title={`No se pudo cargar ${source.name}`} action={retry}>
        {describeError(error)}
      </Notice>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState icon={<SearchX className="size-10" strokeWidth={1.6} />} title="Sin resultados" action={<Link href="/sources" className={buttonClasses()}>Revisar fuentes</Link>}>
        {query ? "Prueba con otro título o revisa cómo está escrito." : "Esta fuente no devolvió mangas."}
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
