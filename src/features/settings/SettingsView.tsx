"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { SheetPage } from "@/components/shell/SheetPage";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Feedback";
import { Segmented, Switch } from "@/components/ui/Fields";
import { clearHistory, emptyLibrary, parseLibraryState, updateSettings } from "@/core/library/library";
import { SAVED_CHAPTERS_LIMIT_BYTES } from "@/core/chapters/policy";
import { CHAPTERS_AHEAD_OPTIONS, type LibraryState, type ThemePreference } from "@/core/library/types";
import { PAPER_OPTIONS, paperAttributes, shownPaper } from "@/features/reader/paper";
import { replaceLibrary, updateLibrary, useLibrary, useLibraryReady } from "@/features/library/store";
import { apiGet } from "@/lib/api";
import { useCopyStatus } from "@/lib/cloud-copy";
import { readNoticesState, turnNoticesOff, turnNoticesOn, type NoticesState } from "@/lib/notices";
import { deleteSavedChapters, useSavedChapters } from "@/lib/saved-chapters";
import { clearDeviceCaches } from "@/lib/stored-responses";
import { cn } from "@/lib/cn";
import { applyTheme } from "@/lib/theme";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
];

const COPY_NOTES = {
  unknown: "Tu biblioteca se guarda en este dispositivo.",
  off: "Los favoritos y el progreso se guardan solo en este dispositivo. Expórtalos para tener una copia.",
  saved: "Tu biblioteca está al día en la nube y en tus otros dispositivos.",
  failed: "No se pudo actualizar la copia en la nube. Tu biblioteca sigue en este dispositivo y se vuelve a intentar sola.",
};

type Feedback = { tone: "positive" | "danger"; message: string };

function summarize(state: LibraryState): string {
  return `${state.favorites.length} favoritos y ${state.progress.length} mangas en curso`;
}

export function SettingsView() {
  const library = useLibrary();
  const copy = useCopyStatus();
  const everywhere = copy.state === "off" ? "" : " También se borran de la copia y de tus otros dispositivos.";
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<LibraryState | null>(null);
  const [confirming, setConfirming] = useState<"history" | "library" | null>(null);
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
    setConfirming(null);
    setFeedback(
      persisted
        ? { tone: "positive", message }
        : { tone: "danger", message: "El navegador no pudo guardar la biblioteca. Libera espacio e inténtalo de nuevo." },
    );
  };

  const { hideUnreadTitles } = library.settings;
  return (
    <SheetPage title="Ajustes" back="/">
      <Group title="Apariencia">
        <div className="py-2.5">
          <Segmented
            label="Apariencia"
            value={theme}
            options={THEME_OPTIONS}
            // The paper follows the theme again until the reader picks another.
            onChange={(value) => updateLibrary((state) => updateSettings(state, { theme: value, paper: "auto" }))}
            className="-mx-1"
          />
        </div>
      </Group>

      <Group title="Lectura">
        <Switch
          label="Ocultar títulos sin leer"
          description="Evita spoilers en la lista y al terminar"
          checked={hideUnreadTitles}
          onChange={(checked) => updateLibrary((state) => updateSettings(state, { hideUnreadTitles: checked }))}
        />
        <PaperPicker />
      </Group>

      <SavedChaptersGroup />

      <NoticesGroup />

      <Group title="Datos" note={COPY_NOTES[copy.state]}>
        <RowButton onClick={exportLibrary}>Exportar biblioteca</RowButton>
        <RowButton onClick={() => fileInput.current?.click()}>Importar biblioteca</RowButton>
        <RowButton danger onClick={() => setConfirming("history")}>
          Borrar historial
        </RowButton>
        <RowButton danger onClick={() => setConfirming("library")}>
          Borrar biblioteca
        </RowButton>
      </Group>
      <input ref={fileInput} type="file" accept="application/json,.json" onChange={onFileChosen} className="sr-only" tabIndex={-1} aria-hidden />

      {pendingImport && (
        <Confirmation
          title="¿Reemplazar tu biblioteca actual?"
          confirm="Reemplazar biblioteca"
          onConfirm={() => finish(pendingImport, "Biblioteca importada.")}
          onCancel={() => setPendingImport(null)}
        >
          El archivo tiene {summarize(pendingImport)}. Reemplaza lo que hay ahora: {summarize(library)}.
        </Confirmation>
      )}
      {confirming === "history" && (
        <Confirmation
          danger
          title="¿Borrar el historial?"
          confirm="Borrar historial"
          onConfirm={() => finish(clearHistory(library), "Historial borrado.")}
          onCancel={() => setConfirming(null)}
        >
          Se olvidan los capítulos leídos y la página en que quedaste en {library.progress.length} mangas. Los favoritos se quedan.{everywhere} No se puede deshacer.
        </Confirmation>
      )}
      {confirming === "library" && (
        <Confirmation
          danger
          title="¿Borrar todo?"
          confirm="Borrar biblioteca"
          onConfirm={() => finish(emptyLibrary(), "Biblioteca borrada.")}
          onCancel={() => setConfirming(null)}
        >
          Se borran {summarize(library)} de este dispositivo.{everywhere} No se puede deshacer; exporta antes si quieres una copia.
        </Confirmation>
      )}
      {feedback && (
        <Notice tone={feedback.tone} className="mt-3">
          {feedback.message}
        </Notice>
      )}

      <AccessGroup />
    </SheetPage>
  );
}

function PaperPicker() {
  const { paper } = useLibrary().settings;
  const ready = useLibraryReady();
  const shown = ready ? shownPaper(paper) : null;
  return (
    <div className="pt-3 pb-3.5">
      <p className="text-[1.0625rem] leading-5.5">Papel</p>
      <div role="group" aria-label="Papel del lector" className="mt-2.5 flex gap-2.5">
        {PAPER_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={shown === value}
            onClick={() => updateLibrary((state) => updateSettings(state, { paper: value }))}
            className={cn("h-16 flex-1 cursor-pointer rounded-2xl", shown === value ? "shadow-[0_0_0_2.5px_var(--accent)]" : "shadow-[0_0_0_1px_rgb(128_128_140/0.45)]")}
          >
            <span {...paperAttributes(value)} className="flex size-full items-center justify-center rounded-2xl bg-paper text-[0.9375rem] font-semibold">
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const AHEAD_OPTIONS = CHAPTERS_AHEAD_OPTIONS.map((value) => ({ value, label: value === 0 ? "No" : String(value) }));

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** Chapters kept on the device: how many, how much they take and how to remove them. */
function SavedChaptersGroup() {
  const { chaptersAhead } = useLibrary().settings;
  const saved = useSavedChapters();
  const bytes = saved.reduce((sum, chapter) => sum + chapter.bytes, 0);
  return (
    <Group
      title="Capítulos guardados"
      note={`Los siguientes se guardan mientras lees, para abrir sin conexión. Los anteriores se borran solos y nunca pasan de ${megabytes(SAVED_CHAPTERS_LIMIT_BYTES)}.`}
    >
      <div className="py-3">
        <p className="mb-2.5 text-[1.0625rem] leading-5.5">Guardar por adelantado</p>
        <Segmented
          label="Capítulos por adelantado"
          value={chaptersAhead}
          options={AHEAD_OPTIONS}
          onChange={(value) => updateLibrary((state) => updateSettings(state, { chaptersAhead: value }))}
          className="-mx-1"
        />
      </div>
      <div className="flex min-h-13.5 items-center justify-between gap-3">
        <p className="text-[1.0625rem] tabular-nums">
          {saved.length === 0 ? "Ninguno todavía" : `${saved.length} ${saved.length === 1 ? "capítulo" : "capítulos"}, ${megabytes(bytes)}`}
        </p>
        {saved.length > 0 && (
          <Button variant="danger" className="-mr-4" onClick={() => void deleteSavedChapters()}>
            Vaciar
          </Button>
        )}
      </div>
    </Group>
  );
}

const NOTICES_NOTES: Partial<Record<NoticesState, string>> = {
  unsupported: "Para recibir avisos en el iPhone, agrega Komorebi a la pantalla de inicio y ábrela desde ahí.",
  blocked: "Los avisos están bloqueados. Permítelos en los ajustes del sistema, en Notificaciones.",
};

/** Shown only when this deployment sends notices. */
function NoticesGroup() {
  const { data: state, mutate } = useSWR("notices", readNoticesState);
  const [failed, setFailed] = useState(false);
  const [changing, setChanging] = useState(false);
  if (!state || state === "unavailable") return null;

  const change = async (on: boolean) => {
    setFailed(false);
    setChanging(true);
    try {
      await mutate(on ? turnNoticesOn() : turnNoticesOff(), { revalidate: false });
    } catch {
      setFailed(true);
    } finally {
      setChanging(false);
    }
  };

  const note = failed ? "No se pudo cambiar. Revisa tu conexión e inténtalo de nuevo." : NOTICES_NOTES[state];
  return (
    <Group title="Avisos" note={note}>
      <Switch
        label="Capítulos nuevos"
        description="De los mangas de tu biblioteca, sin spoilers"
        checked={state === "on"}
        disabled={changing || state === "unsupported" || state === "blocked"}
        onChange={(on) => void change(on)}
      />
    </Group>
  );
}

/** Shown only when this deployment asks for a password. */
function AccessGroup() {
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
    <Group title="Acceso" note="Tu biblioteca se queda en este dispositivo al cerrar sesión.">
      <RowButton disabled={signingOut} onClick={signOut}>
        {signingOut ? "Cerrando sesión" : "Cerrar sesión"}
      </RowButton>
    </Group>
  );
}

/** Rows about one subject on a card, with an explanation under it. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h2 className="mb-2 ml-1 text-[0.9375rem] leading-5 font-semibold text-ink-muted">{title}</h2>
      <div className="divide-y divide-line rounded-card bg-surface px-4">{children}</div>
      {note && <p className="mx-1 mt-2 text-[0.8125rem] leading-4.5 text-ink-muted">{note}</p>}
    </section>
  );
}

function RowButton({ danger = false, children, ...props }: { danger?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" {...props} className={cn("block min-h-13.5 w-full cursor-pointer text-left text-[1.0625rem] disabled:opacity-55", danger && "text-danger")}>
      {children}
    </button>
  );
}

interface ConfirmationProps {
  title: string;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}

function Confirmation({ title, confirm, danger = false, onConfirm, onCancel, children }: ConfirmationProps) {
  return (
    <Notice tone={danger ? "danger" : "info"} title={title} className="mt-3">
      <p>{children}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
          {confirm}
        </Button>
        <Button onClick={onCancel}>Cancelar</Button>
      </div>
    </Notice>
  );
}
