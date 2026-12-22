import { mangaKey } from "@/core/library/library";
import type { LibraryManga, MangaRef } from "@/core/library/types";

/*
 * Motion between screens. Opening a manga grows its cover into the page and
 * going back returns it to its place; the reader comes forward and steps
 * back. It drives the browser's View Transitions directly because React skips
 * them when going back in the history. Without support, screens just change.
 */

type Motion = "cover" | "reader-open" | "reader-close";

const COVER_NAME = "cover";
/** The screen is frozen while the next one renders, so the wait must stay short. */
const MAX_WAIT_MS = 400;
const POLL_MS = 8;

/** The manga opened last: what its card showed and where the card was. */
let opened: { manga: LibraryManga; cover: HTMLElement | null; scrollY: number } | null = null;

/** What the card of a manga showed, so its page can start with it instead of a blank. */
export function openedManga(ref: MangaRef): LibraryManga | null {
  return opened && mangaKey(opened.manga) === mangaKey(ref) ? opened.manga : null;
}

function isShown(element: HTMLElement | null): element is HTMLElement {
  return element !== null && element.isConnected && element.getClientRects().length > 0;
}

/** The router keeps past pages in the document, hidden: only the shown one counts. */
function findShown(selector: string): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(isShown) ?? null;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function until(done: () => boolean): Promise<void> {
  const deadline = performance.now() + MAX_WAIT_MS;
  while (!done() && performance.now() < deadline) await pause(POLL_MS);
}

interface Move {
  motion: Motion;
  navigate: () => void;
  /** Whether the next screen is in the document. */
  arrived: () => boolean;
  coverBefore?: HTMLElement | null;
  coverAfter?: () => HTMLElement | null;
}

function move({ motion, navigate, arrived, coverBefore = null, coverAfter }: Move): void {
  if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    navigate();
    return;
  }
  const root = document.documentElement;
  const named = new Set<HTMLElement>();
  const name = (element: HTMLElement | null) => {
    if (!element) return;
    element.style.setProperty("view-transition-name", COVER_NAME);
    named.add(element);
  };
  const clearNames = () => {
    for (const element of named) element.style.removeProperty("view-transition-name");
    named.clear();
  };

  name(isShown(coverBefore) ? coverBefore : null);
  root.dataset.motion = motion;
  const transition = document.startViewTransition(async () => {
    navigate();
    await until(arrived);
    clearNames();
    const target = coverAfter?.() ?? null;
    // Without its image the cover would land empty and fill in afterwards.
    const image = target?.querySelector("img");
    if (image) await Promise.race([image.decode().catch(() => undefined), pause(MAX_WAIT_MS)]);
    name(target);
  });
  // A skipped transition rejects `ready`; the screen has changed all the same.
  transition.ready.catch(() => undefined);
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      clearNames();
      delete root.dataset.motion;
    });
}

export function openManga(manga: LibraryManga, cover: HTMLElement | null, navigate: () => void): void {
  opened = { manga, cover, scrollY: window.scrollY };
  const target = () => findShown("[data-manga-cover]");
  move({ motion: "cover", navigate, arrived: () => target() !== null, coverBefore: cover, coverAfter: target });
}

export function leaveManga(navigate: () => void): void {
  const from = findShown("[data-manga-cover]");
  move({
    motion: "cover",
    navigate,
    arrived: () => !isShown(from),
    coverBefore: from,
    coverAfter: () => {
      if (!opened || !isShown(opened.cover)) return null;
      // The browser restores the scroll too late for the cover to land in place.
      window.scrollTo(0, opened.scrollY);
      return opened.cover;
    },
  });
}

export function openReader(navigate: () => void): void {
  move({ motion: "reader-open", navigate, arrived: () => findShown("[data-reader]") !== null });
}

export function leaveReader(navigate: () => void): void {
  move({ motion: "reader-close", navigate, arrived: () => findShown("[data-reader]") === null });
}
