"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Library, Puzzle, Settings } from "lucide-react";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { href: "/", label: "Library", Icon: Library },
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/sources", label: "Sources", Icon: Puzzle },
  { href: "/settings", label: "Settings", Icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/manga");
  return pathname.startsWith(href);
}

/** App frame: a side rail on wide screens, a bottom bar on phones. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    // Reaching the shell means the reader is signed in, so pages can be stored.
    navigator.serviceWorker?.ready.then((registration) => registration.active?.postMessage("store-shells"));
  }, []);
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>

      <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-line px-4 py-8 md:flex">
        <Link href="/" className="mb-8 px-3 font-display text-2xl font-medium tracking-tight">
          Komorebi
        </Link>
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-full px-4 font-medium transition-colors duration-200",
                active ? "bg-accent-soft text-accent-strong" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          );
        })}
      </nav>

      <main id="content" className="min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 md:pt-10 md:pb-16">
        {children}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-md">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors duration-200",
                    active ? "text-accent-strong" : "text-ink-muted",
                  )}
                >
                  <span className={cn("flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-200", active && "bg-accent-soft")}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 max-w-prose text-ink-muted">{description}</p>}
      </div>
      {actions}
    </header>
  );
}
