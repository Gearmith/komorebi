import { canStepBackTo, pushed, replaced, startTrail, traversed, type Trail } from "@/core/navigation/trail";

const STORAGE_KEY = "komorebi:trail";
/** Position of an entry in the trail, kept in the entry's own history state. */
const INDEX_KEY = "komorebiIndex";

let trail: Trail | null = null;

function currentPage(): string {
  return window.location.pathname + window.location.search;
}

function save(next: Trail): void {
  trail = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without storage the trail lasts until the page reloads.
  }
}

function restore(): Trail {
  const index: unknown = window.history.state?.[INDEX_KEY];
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null") as Trail | null;
    if (stored && typeof index === "number") return traversed(stored, index, currentPage());
  } catch {
    // Unreadable storage: start over.
  }
  return startTrail(currentPage());
}

/**
 * Starts recording visits. Must run before the router starts: every history
 * write then passes through here and carries its position.
 */
export function recordHistory(): void {
  const { history } = window;
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);

  save(restore());
  replace({ ...history.state, [INDEX_KEY]: trail!.index }, "");

  history.pushState = (state, unused, url) => {
    push({ ...state, [INDEX_KEY]: trail!.index + 1 }, unused, url);
    save(pushed(trail!, currentPage()));
  };
  history.replaceState = (state, unused, url) => {
    replace({ ...state, [INDEX_KEY]: trail!.index }, unused, url);
    save(replaced(trail!, currentPage()));
  };
  // Capture: the trail is up to date before the router reacts.
  window.addEventListener("popstate", (event) => save(traversed(trail!, event.state?.[INDEX_KEY], currentPage())), true);
}

/** Whether the browser's back would land on a page the caller accepts. */
export function previousPageIs(accepts: (page: string) => boolean): boolean {
  return trail !== null && canStepBackTo(trail, accepts);
}
