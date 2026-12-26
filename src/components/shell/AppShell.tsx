"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, WifiOff } from "lucide-react";
import { LibraryIcon, TodayIcon } from "@/components/ui/Icons";
import { Presence } from "@/components/ui/Presence";
import { cn } from "@/lib/cn";

const SECTIONS = [
  { href: "/", label: "Hoy", Icon: TodayIcon },
  { href: "/library", label: "Biblioteca", Icon: LibraryIcon },
];
const SEARCH = "/discover";

/** Entrances that must not repeat when the page is shown again. See `globals.css`. */
const PLAYED_ONCE = new Set(["rise", "screen-in"]);

/** App frame: the page and, on the main sections, the floating bar. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    // Reaching the shell means the reader is signed in, so pages can be stored.
    navigator.serviceWorker?.ready.then((registration) => registration.active?.postMessage("store-shells"));
  }, []);
  return (
    <div
      onAnimationEnd={(event) => {
        if (PLAYED_ONCE.has(event.animationName)) (event.target as HTMLElement).setAttribute("data-played", "");
      }}
    >
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Ir al contenido
      </a>
      <main id="content">{children}</main>
      <OfflineNotice />
      {(pathname === SEARCH || SECTIONS.some(({ href }) => href === pathname)) && <SectionBar pathname={pathname} />}
    </div>
  );
}

function onConnectionChange(listener: () => void): () => void {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** Stays while there is no connection; what failed loads by itself when it returns. */
function OfflineNotice() {
  const online = useSyncExternalStore(onConnectionChange, () => navigator.onLine, () => true);
  return (
    <Presence
      show={!online}
      role="status"
      className="glass fixed inset-x-5 bottom-[calc(var(--bottom)+4.5rem)] z-30 mx-auto flex max-w-sm items-center gap-2.5 rounded-[1.375rem] px-4 py-3 text-[0.9375rem] leading-5"
    >
      <WifiOff aria-hidden className="size-5 shrink-0" />
      Sin conexión. Puedes leer los capítulos guardados.
    </Presence>
  );
}

function SectionBar({ pathname }: { pathname: string }) {
  const active = SECTIONS.findIndex(({ href }) => href === pathname);
  const searching = pathname === SEARCH;
  return (
    <nav aria-label="Secciones" className="fixed inset-x-5 bottom-(--bottom) z-30 mx-auto flex h-15.5 max-w-sm gap-2.5 text-[0.6875rem] leading-[0.8125rem] font-semibold">
      <div className="glass relative flex flex-1 rounded-[1.9375rem] p-1">
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-1 left-1 rounded-[1.6875rem] bg-(--glass-pill) shadow-[0_0_0_0.5px_rgb(17_17_19/0.14),0_2px_8px_rgb(10_15_30/0.14)] transition-[transform,opacity] duration-350 ease-settle",
            active < 0 && "opacity-0",
          )}
          style={{ width: `calc((100% - 0.5rem) / ${SECTIONS.length})`, transform: `translateX(${Math.max(0, active) * 100}%)` }}
        />
        {SECTIONS.map(({ href, label, Icon }, index) => (
          <Link
            key={href}
            href={href}
            aria-current={index === active ? "page" : undefined}
            className={cn("pressable relative flex flex-1 flex-col items-center justify-center gap-0.75", index === active && "text-accent-strong")}
          >
            <Icon className="size-5.5" />
            {label}
          </Link>
        ))}
      </div>
      <Link
        href={SEARCH}
        aria-label="Buscar"
        aria-current={searching ? "page" : undefined}
        className={cn("glass pressable flex w-15.5 items-center justify-center rounded-full", searching && "text-accent-strong")}
      >
        <Search aria-hidden className="size-6" strokeWidth={2.2} />
      </Link>
    </nav>
  );
}
