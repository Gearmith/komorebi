"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { SheetPage } from "@/components/shell/SheetPage";
import { Skeleton } from "@/components/ui/Feedback";
import { Segmented } from "@/components/ui/Fields";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { CatalogPanel } from "./CatalogPanel";
import { InstalledPanel } from "./InstalledPanel";
import { RepositoriesPanel } from "./RepositoriesPanel";

type Tab = "installed" | "catalog" | "repositories";

const TABS: { value: Tab; label: string }[] = [
  { value: "installed", label: "Instaladas" },
  { value: "catalog", label: "Catálogo" },
  { value: "repositories", label: "Repositorios" },
];

export function SourcesView() {
  const params = useSearchParams();
  const router = useRouter();
  const library = useLibrary();
  const ready = useLibraryReady();

  if (!ready) {
    return (
      <SheetPage title="Fuentes" back="/settings">
        <Skeleton className="mt-5 h-64 w-full" />
      </SheetPage>
    );
  }

  // A new reader starts where the first step is: adding a repository.
  const fallbackTab: Tab = library.sources.length > 0 ? "installed" : library.repositories.length === 0 ? "repositories" : "catalog";
  const tab = TABS.find((option) => option.value === params.get("tab"))?.value ?? fallbackTab;
  const showTab = (next: Tab) => router.replace(`/sources?tab=${next}`, { scroll: false });

  return (
    <SheetPage title="Fuentes" back="/settings">
      <Segmented label="Sección" value={tab} options={TABS} onChange={showTab} className="mt-5 mb-5" />
      {tab === "installed" && <InstalledPanel onBrowseCatalog={() => showTab("catalog")} />}
      {tab === "catalog" && <CatalogPanel onAddRepository={() => showTab("repositories")} />}
      {tab === "repositories" && <RepositoriesPanel onAdded={() => showTab("catalog")} />}
    </SheetPage>
  );
}
