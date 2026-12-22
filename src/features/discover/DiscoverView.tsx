"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWRInfinite from "swr/infinite";
import { Heart, Puzzle, SearchX } from "lucide-react";
import { MangaCard, MangaGrid, MangaGridSkeleton } from "@/components/manga/MangaCard";
import { PageHeader } from "@/components/shell/AppShell";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/Feedback";
import { SearchField, Segmented, SelectField } from "@/components/ui/Fields";
import type { BrowseKind } from "@/core/engines/types";
import { isFavorite } from "@/core/library/library";
import type { InstalledSource } from "@/core/library/types";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { describeError, sourceUrl, type MangaListResponse } from "@/lib/api";
import { apiGetAndStore, useStoredAnswer } from "@/lib/stored-responses";

const BROWSE_OPTIONS: { value: BrowseKind; label: string }[] = [
  { value: "popular", label: "Populares" },
  { value: "latest", label: "Recientes" },
];

/** Covers that arrive one after another: about a screen of them. */
const STAGGERED_ITEMS = 12;

/**
 * Browse and search one source. The chosen source, query and tab live in the
 * URL, so going back from a manga returns to the same results.
 */
export function DiscoverView() {
  const params = useSearchParams();
  const router = useRouter();
  const library = useLibrary();
  const ready = useLibraryReady();

  if (!ready) {
    return (
      <>
        <PageHeader title="Descubrir" />
        <MangaGridSkeleton />
      </>
    );
  }
  if (library.sources.length === 0) {
    return (
      <>
        <PageHeader title="Descubrir" />
        <EmptyState
          icon={<Puzzle className="size-6" />}
          title="Aún no hay fuentes"
          action={
            <Link href="/sources" className={buttonClasses("primary")}>
              Agregar una fuente
            </Link>
          }
        >
          Agrega una fuente para explorar y buscar sus mangas.
        </EmptyState>
      </>
    );
  }

  const source = library.sources.find((candidate) => candidate.key === params.get("s")) ?? library.sources[0];
  const query = params.get("q") ?? "";
  const kind: BrowseKind = params.get("kind") === "latest" ? "latest" : "popular";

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
    const text = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    navigate({ q: text });
  };

  return (
    <>
      <PageHeader title="Descubrir" />

      <div className="mb-5 flex flex-col gap-3">
        <form role="search" onSubmit={onSearch} className="flex max-w-2xl gap-2">
          <SearchField
            key={`${source.key}:${query}`}
            name="q"
            label={`Buscar en ${source.name}`}
            placeholder={`Buscar en ${source.name}`}
            defaultValue={query}
            className="flex-1"
          />
          {/* On a phone the keyboard has its own search key. */}
          <Button type="submit" variant="primary" className="max-sm:sr-only">
            Buscar
          </Button>
        </form>
        <div className="flex items-center justify-between gap-3">
          {query ? (
            <p className="min-w-0 truncate text-sm text-ink-muted">
              Resultados de <strong className="font-medium text-ink">“{query}”</strong>
            </p>
          ) : (
            <Segmented label="Orden" value={kind} options={BROWSE_OPTIONS} onChange={(value) => navigate({ kind: value })} />
          )}
          {query && (
            <Button size="sm" variant="ghost" className="shrink-0" onClick={() => navigate({ q: "" })}>
              Borrar búsqueda
            </Button>
          )}
          {!query && library.sources.length > 1 && (
            <SelectField label="Fuente" hideLabel value={source.key} onChange={(event) => navigate({ s: event.target.value, q: "" })} className="max-w-64 min-w-0 flex-1">
              {library.sources.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.name} ({option.lang})
                </option>
              ))}
            </SelectField>
          )}
        </div>
      </div>

      <SourceResults key={`${source.key}:${query}:${kind}`} source={source} query={query} kind={kind} />
    </>
  );
}

interface SourceResultsProps {
  source: InstalledSource;
  query: string;
  kind: BrowseKind;
}

function SourceResults({ source, query, kind }: SourceResultsProps) {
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
  const items = pages.flatMap((page) => page.items.map((item) => ({ ...item, imageReferer: page.imageReferer })));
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
      <EmptyState icon={<SearchX className="size-6" />} title="Sin resultados">
        {query ? "Prueba con otro título o revisa cómo está escrito." : "Esta fuente no devolvió mangas."}
      </EmptyState>
    );
  }

  const hasNextPage = pages.at(-1)?.hasNextPage ?? false;
  const seen = new Set<string>();
  return (
    <>
      <MangaGrid label={query ? `Resultados de ${query}` : "Mangas"}>
        {items
          .filter((item) => !seen.has(item.id) && seen.add(item.id))
          .map((item, index) => {
            const ref = { sourceKey: source.key, mangaId: item.id };
            return (
              <li key={item.id} className="animate-rise" style={{ animationDelay: `${(index % STAGGERED_ITEMS) * 25}ms` }}>
                <MangaCard
                  manga={{ ...ref, title: item.title, coverUrl: item.coverUrl, imageReferer: item.imageReferer }}
                  marker={
                    isFavorite(library, ref) && (
                      <span className="flex size-7 items-center justify-center rounded-full bg-accent text-on-accent shadow-soft">
                        <Heart aria-label="En favoritos" className="size-3.5 fill-current" />
                      </span>
                    )
                  }
                />
              </li>
            );
          })}
      </MangaGrid>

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
