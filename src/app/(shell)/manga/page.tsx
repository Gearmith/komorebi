import { Suspense } from "react";
import type { Metadata } from "next";
import { MangaView } from "@/features/manga/MangaView";

export const metadata: Metadata = { title: "Manga" };

export default function MangaPage() {
  return (
    <Suspense>
      <MangaView />
    </Suspense>
  );
}
