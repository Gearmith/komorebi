"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { CircleCheck, Globe, SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, Notice, Skeleton } from "@/components/ui/Feedback";
import { SearchField, SelectField } from "@/components/ui/Fields";
import type { CatalogSource, RepositoryIndex } from "@/core/catalog/types";
import type { Repository } from "@/core/library/types";
import { useLibrary } from "@/features/library/store";
import { apiGet, describeError, repositoryUrl } from "@/lib/api";
import { SourceRow } from "./SourceRow";
import { INCOMPATIBLE_LABELS, useSourceInstaller } from "./useSourceInstaller";
import { filterCatalog } from "@/core/catalog/filter";

const PAGE_SIZE = 60;
const ALL_LANGUAGES = "";
const languageNames = new Intl.DisplayNames(["es"], { type: "language" });

function languageLabel(code: string): string {
  if (code === "all") return "Varios idiomas";
  try {
    return `${languageNames.of(code) ?? code} (${code})`;
  } catch {
    return code;
  }
}

export function CatalogPanel({ onAddRepository }: { onAddRepository: () => void }) {
  const { repositories } = useLibrary();
  const [repositoryUrlChoice, setRepositoryUrlChoice] = useState("");
  const repository = repositories.find((candidate) => candidate.url === repositoryUrlChoice) ?? repositories[0];

  if (!repository) {
    return (
      <EmptyState
        icon={<Globe className="size-10" strokeWidth={1.6} />}
        title="Primero agrega un repositorio"
        action={
          <Button variant="primary" onClick={onAddRepository}>
            Agregar un repositorio
          </Button>
        }
      >
        El catálogo muestra las fuentes de tus repositorios.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {repositories.length > 1 && (
        <SelectField label="Repositorio" value={repository.url} onChange={(event) => setRepositoryUrlChoice(event.target.value)} className="sm:w-72">
          {repositories.map((option) => (
            <option key={option.url} value={option.url}>
              {option.name}
            </option>
          ))}
        </SelectField>
      )}
      <RepositoryCatalog key={repository.url} repository={repository} />
    </div>
  );
}

function RepositoryCatalog({ repository }: { repository: Repository }) {
  const library = useLibrary();
  const { install, isChecking } = useSourceInstaller();
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const { data, error, isLoading, mutate } = useSWR<RepositoryIndex>(repositoryUrl(repository.url), apiGet, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const showAdult = library.settings.showAdultSources;
  const sources = useMemo(
    () => (data?.sources ?? []).filter((source) => showAdult || source.rating !== "adult"),
    [data, showAdult],
  );
  const languages = useMemo(() => [...new Set(sources.map((source) => source.lang))].sort(), [sources]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (error || !data) {
    return (
      <Notice tone="danger" title={`No se pudo cargar ${repository.name}`} action={<Button size="sm" onClick={() => mutate()}>Reintentar</Button>}>
        {describeError(error)}
      </Notice>
    );
  }

  // Until the reader picks one, start on their own language when the catalog has it.
  const browserLanguage = navigator.language.split("-")[0];
  const activeLanguage = language ?? (languages.includes(browserLanguage) ? browserLanguage : ALL_LANGUAGES);
  const matches = filterCatalog(sources, { language: activeLanguage === ALL_LANGUAGES ? null : activeLanguage, query: search });
  const inOtherLanguages = activeLanguage === ALL_LANGUAGES ? 0 : matches.filter((source) => source.lang !== activeLanguage).length;

  const onInstall = async (source: CatalogSource) => {
    setMessages((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== source.id)));
    const result = await install({
      key: source.id,
      name: source.name,
      lang: source.lang,
      baseUrl: source.baseUrl,
      iconUrl: source.iconUrl,
      repositoryUrl: repository.url,
    });
    if (!result.installed) setMessages((current) => ({ ...current, [source.id]: result.message }));
  };

  return (
    <>
      <Notice>
        Komorebi lee las fuentes con sus propios motores. Cada una se prueba al agregarla, así sabes enseguida si se puede leer.
      </Notice>

      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField
          label="Buscar fuentes"
          placeholder="Buscar fuentes"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="flex-1"
        />
        <SelectField
          label="Idioma"
          hideLabel
          value={activeLanguage}
          onChange={(event) => {
            setLanguage(event.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="sm:w-64"
        >
          <option value={ALL_LANGUAGES}>Todos los idiomas</option>
          {languages.map((code) => (
            <option key={code} value={code}>
              {languageLabel(code)}
            </option>
          ))}
        </SelectField>
      </div>

      <p aria-live="polite" className="text-sm text-ink-muted">
        {matches.length} {matches.length === 1 ? "fuente" : "fuentes"}
        {inOtherLanguages > 0 && `, ${inOtherLanguages} en otros idiomas`}
      </p>

      {matches.length === 0 ? (
        <EmptyState icon={<SearchX className="size-10" strokeWidth={1.6} />} title="Ninguna fuente coincide">
          Prueba con otro nombre o idioma.
        </EmptyState>
      ) : (
        <ul aria-label="Catálogo" className="divide-y divide-line overflow-hidden rounded-card bg-surface">
          {matches.slice(0, visibleCount).map((source) => {
            const installed = library.sources.some((candidate) => candidate.key === source.id);
            const incompatible = library.incompatible[source.id];
            const checking = isChecking(source.id);
            const message = messages[source.id];
            return (
              <SourceRow
                key={`${source.id}:${source.lang}`}
                name={source.name}
                lang={source.lang}
                baseUrl={source.baseUrl}
                iconUrl={source.iconUrl}
                badges={source.rating === "adult" && <Badge tone="danger">18+</Badge>}
                message={
                  message && (
                    <p role="status" className="mt-1 pl-13 text-sm text-ink-muted">
                      {message}
                    </p>
                  )
                }
              >
                {installed ? (
                  <Badge tone="positive">
                    <CircleCheck aria-hidden className="size-3.5" />
                    Instalada
                  </Badge>
                ) : (
                  <>
                    {incompatible && !checking && <Badge tone="danger">{INCOMPATIBLE_LABELS[incompatible]}</Badge>}
                    <Button size="sm" variant={incompatible ? "ghost" : "secondary"} loading={checking} onClick={() => void onInstall(source)}>
                      {checking ? "Probando" : incompatible ? "Probar de nuevo" : "Agregar"}
                    </Button>
                  </>
                )}
              </SourceRow>
            );
          })}
        </ul>
      )}

      {matches.length > visibleCount && (
        <div className="flex justify-center">
          <Button onClick={() => setVisibleCount(visibleCount + PAGE_SIZE)}>Ver más</Button>
        </div>
      )}
    </>
  );
}
