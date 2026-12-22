import { Suspense } from "react";
import type { Metadata } from "next";
import { DiscoverView } from "@/features/discover/DiscoverView";

export const metadata: Metadata = { title: "Descubrir" };

export default function DiscoverPage() {
  return (
    <Suspense>
      <DiscoverView />
    </Suspense>
  );
}
