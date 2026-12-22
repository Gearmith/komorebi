"use client";

import { useState, type FormEvent } from "react";
import { Globe, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Fields";
import type { RepositoryIndex } from "@/core/catalog/types";
import { addRepository, removeRepository } from "@/core/library/library";
import { updateLibrary, useLibrary } from "@/features/library/store";
import { apiGet, describeError, repositoryUrl } from "@/lib/api";

const KEIYOUSHI_INDEX = "https://github.com/keiyoushi/extensions/raw/repo/index.pb";

export function RepositoriesPanel({ onAdded }: { onAdded: () => void }) {
  const { repositories } = useLibrary();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const add = async (address: string) => {
    const trimmed = address.trim();
    if (!trimmed) return setError("Escribe la dirección del índice de un repositorio.");
    if (repositories.some((repository) => repository.url === trimmed)) return setError("Este repositorio ya está agregado.");

    setAdding(true);
    setError("");
    try {
      // Reading the index first proves the address is a real repository.
      const index = await apiGet<RepositoryIndex>(repositoryUrl(trimmed));
      updateLibrary((state) => addRepository(state, { url: trimmed, name: index.name || new URL(trimmed).hostname }, Date.now()));
      setUrl("");
      onAdded();
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setAdding(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void add(url);
  };

  const hasKeiyoushi = repositories.some((repository) => repository.url === KEIYOUSHI_INDEX);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
        <TextField
          label="Dirección del repositorio"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://…/index.pb"
          hint="La dirección de un archivo index.pb con formato de Keiyoushi."
          value={url}
          error={error}
          onChange={(event) => setUrl(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" loading={adding}>
            Agregar repositorio
          </Button>
          {!hasKeiyoushi && (
            <Button disabled={adding} onClick={() => void add(KEIYOUSHI_INDEX)}>
              Usar el repositorio de Keiyoushi
            </Button>
          )}
        </div>
      </form>

      {repositories.length === 0 ? (
        <EmptyState icon={<Globe className="size-6" />} title="Aún no hay repositorios">
          Un repositorio es una lista de fuentes. Agrega uno para ver su catálogo.
        </EmptyState>
      ) : (
        <ul aria-label="Repositorios" className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {repositories.map((repository) => (
            <li key={repository.url} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{repository.name}</p>
                <p className="truncate text-sm text-ink-muted">{repository.url}</p>
              </div>
              <IconButton
                label={`Quitar ${repository.name}`}
                onClick={() => updateLibrary((state) => removeRepository(state, repository.url))}
              >
                <Trash2 aria-hidden className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      {repositories.length > 0 && <Notice>Al quitar un repositorio se conservan las fuentes que ya instalaste.</Notice>}
    </div>
  );
}
