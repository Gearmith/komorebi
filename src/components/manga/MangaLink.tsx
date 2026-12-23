"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LibraryManga } from "@/core/library/types";
import { cn } from "@/lib/cn";
import { mangaHref } from "@/core/navigation/routes";
import { openManga } from "@/lib/view-motion";

interface MangaLinkProps {
  manga: LibraryManga;
  className?: string;
  "aria-label"?: string;
  children: ReactNode;
}

/** Opens a manga. The cover inside the link, if any, grows into the page. */
export function MangaLink({ manga, className, children, ...props }: MangaLinkProps) {
  const router = useRouter();
  const link = useRef<HTMLAnchorElement>(null);
  const href = mangaHref(manga);
  return (
    <Link
      {...props}
      ref={link}
      href={href}
      onNavigate={(event) => {
        event.preventDefault();
        openManga(manga, link.current?.querySelector<HTMLElement>("[data-cover]") ?? null, () => router.push(href));
      }}
      className={cn("pressable", className)}
    >
      {children}
    </Link>
  );
}
