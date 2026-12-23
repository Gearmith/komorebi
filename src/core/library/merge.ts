import { emptyLibrary, mangaKey } from "./library";
import type { Favorite, LibraryState, MangaRef, Progress, Settings } from "./types";

/*
 * Joins the library of this device with the copy in the cloud. `base` is what
 * both had the last time they agreed: something in `base` that one side no
 * longer has was removed there, and something new was added there.
 */

function byKey<T extends MangaRef>(entries: readonly T[]): Map<string, T> {
  return new Map(entries.map((entry) => [mangaKey(entry), entry]));
}

function mergeEntries<T extends MangaRef>(base: readonly T[], local: readonly T[], remote: readonly T[], time: (entry: T) => number): T[] {
  const [before, here, there] = [byKey(base), byKey(local), byKey(remote)];
  const merged: T[] = [];
  for (const key of new Set([...here.keys(), ...there.keys()])) {
    const [mine, theirs, known] = [here.get(key), there.get(key), before.get(key)];
    if (mine && theirs) {
      // Only one side moved: that one counts, even back to an earlier time, as when a file is imported.
      const onlyOneMoved = known && (time(mine) === time(known)) !== (time(theirs) === time(known));
      const useTheirs = onlyOneMoved ? time(mine) === time(known) : time(theirs) > time(mine);
      merged.push(useTheirs ? theirs : mine);
    } else {
      const only = (mine ?? theirs)!;
      // The other side removed it, unless it was used here after that.
      if (!known || time(only) !== time(known)) merged.push(only);
    }
  }
  return merged.sort((a, b) => time(b) - time(a) || mangaKey(a).localeCompare(mangaKey(b)));
}

function mergeRead(base: LibraryState["readChapters"], local: LibraryState["readChapters"], remote: LibraryState["readChapters"]): LibraryState["readChapters"] {
  const merged: LibraryState["readChapters"] = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const [before, here, there] = [new Set(base[key]), new Set(local[key]), new Set(remote[key])];
    const ids = [...new Set([...here, ...there])].filter((id) => !before.has(id) || (here.has(id) && there.has(id)));
    if (ids.length > 0) merged[key] = ids;
  }
  return merged;
}

function mergeSettings(base: Settings, local: Settings, remote: Settings): Settings {
  const changedHere = Object.entries(local).filter(([name, value]) => value !== base[name as keyof Settings]);
  return { ...remote, ...Object.fromEntries(changedHere) };
}

/** @param base `null` when this device never agreed with the copy: nothing counts as removed. */
export function mergeLibraries(base: LibraryState | null, local: LibraryState, remote: LibraryState): LibraryState {
  const before = base ?? emptyLibrary();
  return {
    version: 1,
    favorites: mergeEntries<Favorite>(before.favorites, local.favorites, remote.favorites, (entry) => entry.addedAt),
    progress: mergeEntries<Progress>(before.progress, local.progress, remote.progress, (entry) => entry.updatedAt),
    readChapters: mergeRead(before.readChapters, local.readChapters, remote.readChapters),
    settings: mergeSettings(before.settings, local.settings, remote.settings),
  };
}

/** Text that is equal for libraries that say the same, whatever the order they were written in. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, item: unknown) =>
    typeof item === "object" && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}

export function sameLibrary(a: LibraryState, b: LibraryState): boolean {
  const comparable = (state: LibraryState) =>
    canonical({
      ...state,
      readChapters: Object.fromEntries(
        Object.entries(state.readChapters)
          .filter(([, ids]) => ids.length > 0)
          .map(([key, ids]) => [key, ids.toSorted()]),
      ),
    });
  return comparable(a) === comparable(b);
}
