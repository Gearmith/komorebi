"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MangaRef } from "@/core/library/types";
import { readerHref } from "@/core/navigation/routes";
import { openReader } from "@/lib/view-motion";

interface ReaderLinkProps extends Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> {
  manga: MangaRef;
  chapterId: string;
}

/** Opens a chapter, bringing the reader forward. */
export function ReaderLink({ manga, chapterId, ...props }: ReaderLinkProps) {
  const router = useRouter();
  const href = readerHref(manga, chapterId);
  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        event.preventDefault();
        openReader(() => router.push(href));
      }}
    />
  );
}
