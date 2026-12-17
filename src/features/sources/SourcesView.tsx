"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shell/AppShell";
import { Skeleton } from "@/components/ui/Feedback";
import { Segmented } from "@/components/ui/Fields";
import { useLibrary, useLibraryReady } from "@/features/library/store";
import { CatalogPanel } from "./CatalogPanel";
import { InstalledPanel } from "./InstalledPanel";
import { RepositoriesPanel } from "./RepositoriesPanel";

type Tab = "installed" | "catalog" | "repositories";

const TABS: { value: Tab; label: string }[] = [
  { value: "installed", label: "Installed" },
  { value: "catalog", label: "Catalog" },
  { value: "repositories", label: "Repositories" },
];

export function SourcesView() {
  const params = useSearchParams();
  const router = useRouter();
  const library = useLibrary();
  const ready = useLibraryReady();

  if (!ready) {
    return (
      <>
        <PageHeader title="Sources" />
        <Skeleton className="h-64 w-full" />
      </>
    );
  }

  // A new reader starts where the first step is: adding a repository.
  const fallbackTab: Tab = library.repositories.length === 0 ? "repositories" : library.sources.length === 0 ? "catalog" : "installed";
  const tab = TABS.find((option) => option.value === params.get("tab"))?.value ?? fallbackTab;
  const showTab = (next: Tab) => router.replace(`/sources?tab=${next}`, { scroll: false });

  return (
    <>
      <PageHeader title="Sources" description="Repositories list sources. Add the sources you want to read from." />
      <div className="mb-6">
        <Segmented label="Section" value={tab} options={TABS} onChange={showTab} />
      </div>
      {tab === "installed" && <InstalledPanel onBrowseCatalog={() => showTab("catalog")} />}
      {tab === "catalog" && <CatalogPanel onAddRepository={() => showTab("repositories")} />}
      {tab === "repositories" && <RepositoriesPanel onAdded={() => showTab("catalog")} />}
    </>
  );
}
