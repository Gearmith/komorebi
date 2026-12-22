"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Compass, Puzzle, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { Badge, EmptyState, Notice } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Fields";
import type { EngineId } from "@/core/engines/types";
import { uninstallSource } from "@/core/library/library";
import { updateLibrary, useLibrary } from "@/features/library/store";
import { cn } from "@/lib/cn";
import { SourceRow } from "./SourceRow";
import { useSourceInstaller } from "./useSourceInstaller";

const ENGINE_LABELS: Record<EngineId, string> = {
  mangadex: "MangaDex",
  inmanga: "InManga",
  mangaoni: "MangaOni",
  madara: "Madara",
  mangathemesia: "MangaThemesia",
};

export function InstalledPanel({ onBrowseCatalog }: { onBrowseCatalog: () => void }) {
  const { sources } = useLibrary();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {sources.length === 0 ? (
        <EmptyState
          icon={<Puzzle className="size-6" />}
          title="No hay fuentes instaladas"
          action={
            <Button variant="primary" onClick={onBrowseCatalog}>
              Ver el catálogo
            </Button>
          }
        >
          Agrega fuentes desde un catálogo, o una por su dirección aquí abajo.
        </EmptyState>
      ) : (
        <ul aria-label="Fuentes instaladas" className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {sources.map((source) => (
            <SourceRow
              key={source.key}
              name={source.name}
              lang={source.lang}
              baseUrl={source.baseUrl}
              iconUrl={source.iconUrl}
              badges={<Badge tone="accent">{ENGINE_LABELS[source.engine]}</Badge>}
            >
              <Link
                href={`/discover?s=${encodeURIComponent(source.key)}`}
                aria-label={`Explorar ${source.name}`}
                title={`Explorar ${source.name}`}
                className={cn("inline-flex size-11 items-center justify-center rounded-full transition-colors duration-200 hover:bg-surface-muted")}
              >
                <Compass aria-hidden className="size-4" />
              </Link>
              <IconButton label={`Quitar ${source.name}`} onClick={() => updateLibrary((state) => uninstallSource(state, source.key))}>
                <Trash2 aria-hidden className="size-4" />
              </IconButton>
            </SourceRow>
          ))}
        </ul>
      )}

      <ManualSourceForm />
    </div>
  );
}

/** Adds a source that is not in any repository, by its website address. */
function ManualSourceForm() {
  const { sources } = useLibrary();
  const { install, isChecking } = useSourceInstaller();
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [lang, setLang] = useState("es");
  const [errors, setErrors] = useState<{ name?: string; baseUrl?: string }>({});
  const [result, setResult] = useState<{ tone: "positive" | "danger"; message: string } | null>(null);

  const normalizedUrl = baseUrl.trim().replace(/\/+$/, "");
  const key = `manual:${normalizedUrl}|${lang.trim()}`;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setResult(null);
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "Escribe un nombre para la fuente.";
    if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(normalizedUrl)) nextErrors.baseUrl = "Escribe una dirección que empiece con https://";
    else if (sources.some((source) => source.key === key)) nextErrors.baseUrl = "Esta fuente ya está instalada.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const outcome = await install({
      key,
      name: name.trim(),
      lang: lang.trim() || "en",
      baseUrl: normalizedUrl,
      iconUrl: "",
      repositoryUrl: null,
    });
    if (outcome.installed) {
      setResult({ tone: "positive", message: `Se agregó ${name.trim()}.` });
      setName("");
      setBaseUrl("");
    } else {
      setResult({ tone: "danger", message: outcome.message });
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-medium">Agregar una fuente a mano</h2>
        <p className="text-sm text-ink-muted">Para un sitio que no está en tus repositorios. Se prueba antes de agregarla.</p>
      </div>
      <TextField label="Nombre" value={name} error={errors.name} autoComplete="off" onChange={(event) => setName(event.target.value)} />
      <TextField
        label="Dirección del sitio"
        type="url"
        inputMode="url"
        autoComplete="off"
        placeholder="https://ejemplo.com"
        value={baseUrl}
        error={errors.baseUrl}
        onChange={(event) => setBaseUrl(event.target.value)}
      />
      <TextField
        label="Código de idioma"
        hint="Dos letras, como es o en."
        value={lang}
        maxLength={8}
        autoComplete="off"
        onChange={(event) => setLang(event.target.value)}
        className="sm:w-48"
      />
      {result && <Notice tone={result.tone}>{result.message}</Notice>}
      <div>
        <Button type="submit" variant="primary" loading={isChecking(key)}>
          {isChecking(key) ? "Probando fuente" : "Agregar fuente"}
        </Button>
      </div>
    </form>
  );
}
