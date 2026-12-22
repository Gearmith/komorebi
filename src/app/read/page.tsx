import { Suspense } from "react";
import type { Metadata } from "next";
import { ReaderView } from "@/features/reader/ReaderView";

export const metadata: Metadata = { title: "Lector" };

export default function ReaderPage() {
  return (
    <Suspense>
      <ReaderView />
    </Suspense>
  );
}
