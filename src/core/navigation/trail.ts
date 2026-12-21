/*
 * The pages visited in this tab, in step with the browser history. The
 * browser does not tell a page what comes before it, so "Back" could not know
 * whether it would land on the parent page, in the reader or outside the app.
 */

export interface Trail {
  /** Path and query of each history entry. */
  pages: string[];
  /** Entry being shown. */
  index: number;
}

export function startTrail(page: string): Trail {
  return { pages: [page], index: 0 };
}

/** A new visit: it drops the pages ahead, as the browser does. */
export function pushed(trail: Trail, page: string): Trail {
  return { pages: [...trail.pages.slice(0, trail.index + 1), page], index: trail.index + 1 };
}

/** The current entry now shows another page. */
export function replaced(trail: Trail, page: string): Trail {
  return { ...trail, pages: trail.pages.with(trail.index, page) };
}

/** The browser moved to an existing entry. An entry the trail does not know starts a new one. */
export function traversed(trail: Trail, index: number | undefined, page: string): Trail {
  return index === undefined || index >= trail.pages.length ? startTrail(page) : replaced({ ...trail, index }, page);
}

/** Whether the previous entry exists and is a page the caller accepts. */
export function canStepBackTo(trail: Trail, accepts: (page: string) => boolean): boolean {
  return trail.index > 0 && accepts(trail.pages[trail.index - 1]);
}

/** Pages a manga can be opened from. The reader and the sign-in page are not places to return to. */
export function isBrowsingPage(page: string): boolean {
  const path = page.split("?")[0];
  return path !== "/read" && path !== "/login" && path !== "/manga";
}
