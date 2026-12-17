import { Suspense } from "react";
import type { Metadata } from "next";
import { SourcesView } from "@/features/sources/SourcesView";

export const metadata: Metadata = { title: "Sources" };

export default function SourcesPage() {
  return (
    <Suspense>
      <SourcesView />
    </Suspense>
  );
}
