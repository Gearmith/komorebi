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
import type { LibraryState, ThemePreference } from "@/core/library/types";
import { replaceLibrary, updateLibrary, useLibrary } from "@/features/library/store";
import { apiGet } from "@/lib/api";
import { clearDeviceCaches } from "@/lib/stored-responses";
import { applyTheme } from "@/lib/theme";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

type Feedback = { tone: "positive" | "danger"; message: string };

function summarize(state: LibraryState): string {
  return `${state.favorites.length} favorites, ${state.progress.length} manga in progress and ${state.sources.length} sources`;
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
      setFeedback({ tone: "danger", message: "That file is not a Komorebi library export. Choose a file exported from this page." });
    }
  };

  const finish = (state: LibraryState, message: string) => {
    const persisted = replaceLibrary(state);
    setPendingImport(null);
    setConfirmingClear(false);
    setFeedback(
      persisted
        ? { tone: "positive", message }
        : { tone: "danger", message: "Your browser refused to store the library. Free some site storage and try again." },
    );
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex max-w-2xl flex-col gap-6">
        <Section title="Appearance">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">Theme</p>
            <Segmented
              label="Theme"
              value={theme}
              options={THEME_OPTIONS}
              onChange={(value) => updateLibrary((state) => updateSettings(state, { theme: value }))}
            />
          </div>
        </Section>

        <Section title="Catalog">
          <Switch
            label="Show 18+ sources"
            description="Lists adult-only sources in repository catalogs."
            checked={library.settings.showAdultSources}
            onChange={(checked) => updateLibrary((state) => updateSettings(state, { showAdultSources: checked }))}
          />
        </Section>

        <Section title="Your library" description="Favorites, progress and sources are stored in this browser only. Export them to move to another device or to keep a backup.">
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download aria-hidden className="size-4" />} onClick={exportLibrary}>
              Export library
            </Button>
            <Button icon={<Upload aria-hidden className="size-4" />} onClick={() => fileInput.current?.click()}>
              Import library
            </Button>
            <input ref={fileInput} type="file" accept="application/json,.json" onChange={onFileChosen} className="sr-only" tabIndex={-1} aria-hidden />
            <Button variant="danger" icon={<Trash2 aria-hidden className="size-4" />} onClick={() => setConfirmingClear(true)}>
              Clear library
            </Button>
          </div>

          {pendingImport && (
            <Notice title="Replace your current library?">
              <p>
                The file holds {summarize(pendingImport)}. It replaces what this browser has now: {summarize(library)}.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => finish(pendingImport, "Library imported.")}>
                  Replace library
                </Button>
                <Button size="sm" onClick={() => setPendingImport(null)}>
                  Cancel
                </Button>
              </div>
            </Notice>
          )}

          {confirmingClear && (
            <Notice tone="danger" title="Clear everything?">
              <p>This removes {summarize(library)} from this browser. It cannot be undone; export first if you want a backup.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="danger" onClick={() => finish(emptyLibrary(), "Library cleared.")}>
                  Clear library
                </Button>
                <Button size="sm" onClick={() => setConfirmingClear(false)}>
                  Cancel
                </Button>
              </div>
            </Notice>
          )}

          {feedback && <Notice tone={feedback.tone}>{feedback.message}</Notice>}
        </Section>

        <AccessSection />

        <Section title="About sources">
          <p className="text-ink-muted">
            Repository sources are Android extensions, which a website cannot run. Komorebi reads sites with its own engines: MangaDex,
            InManga, MangaOni, and sites built on the Madara and MangaThemesia themes. Other sources appear in the catalog but cannot be read yet,
            and some sites block automated readers.
          </p>
        </Section>
      </div>
    </>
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
    <Section title="Access" description="This deployment is protected by a password. Your library stays in this browser after you sign out.">
      <div>
        <Button icon={<LogOut aria-hidden className="size-4" />} loading={signingOut} onClick={signOut}>
          Sign out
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
