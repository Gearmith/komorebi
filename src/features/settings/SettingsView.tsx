"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Download, LogOut, Trash2, Upload } from "lucide-react";
import { PageHeader } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Feedback";
import { Segmented, Switch } from "@/components/ui/Fields";
import { emptyLibrary, parseLibraryState, updateSettings } from "@/core/library/library";
import { SAVED_CHAPTERS_LIMIT_BYTES } from "@/core/chapters/policy";
import { CHAPTERS_AHEAD_OPTIONS, type LibraryState, type ThemePreference } from "@/core/library/types";
import { replaceLibrary, updateLibrary, useLibrary } from "@/features/library/store";
import { apiGet } from "@/lib/api";
import { deleteSavedChapters, useSavedChapters } from "@/lib/saved-chapters";
import { clearDeviceCaches } from "@/lib/stored-responses";
import { applyTheme } from "@/lib/theme";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
];

type Feedback = { tone: "positive" | "danger"; message: string };

function summarize(state: LibraryState): string {
  return `${state.favorites.length} favoritos, ${state.progress.length} mangas en curso y ${state.sources.length} fuentes`;
}

export function SettingsView() {
  const library = useLibrary();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<LibraryState | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const { theme } = library.settings;
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const exportLibrary = () => {
    const blob = new Blob([JSON.stringify(library, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `komorebi-library-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const onFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFeedback(null);
    try {
      setPendingImport(parseLibraryState(JSON.parse(await file.text())));
    } catch {
      setPendingImport(null);
      setFeedback({ tone: "danger", message: "Ese archivo no es una biblioteca de Komorebi. Elige uno exportado desde esta página." });
    }
  };

  const finish = (state: LibraryState, message: string) => {
    const persisted = replaceLibrary(state);
    setPendingImport(null);
    setConfirmingClear(false);
    setFeedback(
      persisted
        ? { tone: "positive", message }
        : { tone: "danger", message: "El navegador no pudo guardar la biblioteca. Libera espacio e inténtalo de nuevo." },
    );
  };

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex max-w-2xl flex-col gap-6">
        <Section title="Apariencia">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">Tema</p>
            <Segmented
              label="Tema"
              value={theme}
              options={THEME_OPTIONS}
              onChange={(value) => updateLibrary((state) => updateSettings(state, { theme: value }))}
            />
          </div>
        </Section>

        <SavedChaptersSection />

        <Section title="Catálogo">
          <Switch
            label="Mostrar fuentes +18"
            description="Incluye en el catálogo las fuentes solo para adultos."
            checked={library.settings.showAdultSources}
            onChange={(checked) => updateLibrary((state) => updateSettings(state, { showAdultSources: checked }))}
          />
        </Section>

        <Section title="Tu biblioteca" description="Los favoritos, el progreso y las fuentes se guardan solo en este dispositivo. Expórtalos para tener una copia o llevarlos a otro.">
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download aria-hidden className="size-4" />} onClick={exportLibrary}>
              Exportar biblioteca
            </Button>
            <Button icon={<Upload aria-hidden className="size-4" />} onClick={() => fileInput.current?.click()}>
              Importar biblioteca
            </Button>
            <input ref={fileInput} type="file" accept="application/json,.json" onChange={onFileChosen} className="sr-only" tabIndex={-1} aria-hidden />
            <Button variant="danger" icon={<Trash2 aria-hidden className="size-4" />} onClick={() => setConfirmingClear(true)}>
              Borrar biblioteca
            </Button>
          </div>

          {pendingImport && (
            <Notice title="¿Reemplazar tu biblioteca actual?">
              <p>
                El archivo tiene {summarize(pendingImport)}. Reemplaza lo que hay ahora: {summarize(library)}.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => finish(pendingImport, "Biblioteca importada.")}>
                  Reemplazar biblioteca
                </Button>
                <Button size="sm" onClick={() => setPendingImport(null)}>
                  Cancelar
                </Button>
              </div>
            </Notice>
          )}

          {confirmingClear && (
            <Notice tone="danger" title="¿Borrar todo?">
              <p>Se borran {summarize(library)} de este dispositivo. No se puede deshacer; exporta antes si quieres una copia.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="danger" onClick={() => finish(emptyLibrary(), "Biblioteca borrada.")}>
                  Borrar biblioteca
                </Button>
                <Button size="sm" onClick={() => setConfirmingClear(false)}>
                  Cancelar
                </Button>
              </div>
            </Notice>
          )}

          {feedback && <Notice tone={feedback.tone}>{feedback.message}</Notice>}
        </Section>

        <AccessSection />

        <Section title="Sobre las fuentes">
          <p className="text-ink-muted">
            Las fuentes de los repositorios son extensiones de Android, que un sitio web no puede ejecutar. Komorebi lee los sitios con sus
            propios motores: MangaDex, InManga, MangaOni y los sitios hechos con los temas Madara y MangaThemesia. Las demás fuentes aparecen en
            el catálogo, pero aún no se pueden leer, y algunos sitios bloquean los lectores automáticos.
          </p>
        </Section>
      </div>
    </>
  );
}

const AHEAD_OPTIONS = CHAPTERS_AHEAD_OPTIONS.map((value) => ({ value, label: value === 0 ? "No" : String(value) }));

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** Chapters kept on the device: how many, how much they take and how to remove them. */
function SavedChaptersSection() {
  const { chaptersAhead } = useLibrary().settings;
  const saved = useSavedChapters();
  const bytes = saved.reduce((sum, chapter) => sum + chapter.bytes, 0);
  return (
    <Section
      title="Capítulos guardados"
      description={`Mientras lees, los capítulos siguientes se guardan para abrir sin conexión. Los anteriores se borran solos y nunca ocupan más de ${megabytes(SAVED_CHAPTERS_LIMIT_BYTES)}.`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">Guardar por adelantado</p>
        <Segmented
          label="Capítulos por adelantado"
          value={chaptersAhead}
          options={AHEAD_OPTIONS}
          onChange={(value) => updateLibrary((state) => updateSettings(state, { chaptersAhead: value }))}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted tabular-nums">
          {saved.length === 0 ? "No hay capítulos guardados." : `${saved.length} ${saved.length === 1 ? "capítulo" : "capítulos"}, ${megabytes(bytes)}`}
        </p>
        {saved.length > 0 && (
          <Button size="sm" variant="danger" icon={<Trash2 aria-hidden className="size-4" />} onClick={() => void deleteSavedChapters()}>
            Borrar capítulos
          </Button>
        )}
      </div>
    </Section>
  );
}

/** Shown only when this deployment asks for a password. */
function AccessSection() {
  const router = useRouter();
  const { data } = useSWR<{ enabled: boolean }>("/api/access", apiGet, { revalidateOnFocus: false });
  const [signingOut, setSigningOut] = useState(false);
  if (!data?.enabled) return null;

  const signOut = async () => {
    setSigningOut(true);
    await fetch("/api/access", { method: "DELETE" }).catch(() => null);
    await clearDeviceCaches();
    router.replace("/login");
    router.refresh();
  };

  return (
    <Section title="Acceso" description="Esta app está protegida con contraseña. Tu biblioteca se queda en este dispositivo al cerrar sesión.">
      <div>
        <Button icon={<LogOut aria-hidden className="size-4" />} loading={signingOut} onClick={signOut}>
          Cerrar sesión
        </Button>
      </div>
    </Section>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-medium">{title}</h2>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
