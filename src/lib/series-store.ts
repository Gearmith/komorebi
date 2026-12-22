"use client";

import { useSyncExternalStore } from "react";
import type { Chapter } from "@/core/engines/types";
import { mangaKey } from "@/core/library/library";
import { digestSeries, parseSeries, type SeriesDigests } from "@/core/library/series";
import type { InstalledSource, LibraryManga, MangaRef } from "@/core/library/types";
import { sourceUrl, type MangaResponse } from "./api";
import { apiGetAndStore } from "./stored-responses";

/*
 * What the app knows about the chapters of each manga: how many there are and
 * the newest. It can always be asked again, so it is not part of the library.
 */
const STORAGE_KEY = "komorebi:series:v1";
/** Sources update a few times a day at most. */
const CHECK_AGAIN_MS = 3 * 60 * 60 * 1000;
/** Each check is a request to the source: a visit makes a few, the oldest first. */
const CHECKS_PER_VISIT = 12;
const PARALLEL_CHECKS = 2;

const NONE: SeriesDigests = {};
const listeners = new Set<() => void>();
let series: SeriesDigests | null = null;

function read(): SeriesDigests {
  if (series) return series;
  try {
    series = parseSeries(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}"));
  } catch {
    series = NONE;
  }
  return series;
}

function write(next: SeriesDigests): void {
  series = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full: it lasts until the app closes and is asked again.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSeries(): SeriesDigests {
  return useSyncExternalStore(subscribe, read, () => NONE);
}

/** Keeps what the source just answered about a manga. */
export function recordSeries(ref: MangaRef, chapters: Chapter[]): void {
  const key = mangaKey(ref);
  const digest = digestSeries(chapters, read()[key] ?? null, Date.now());
  if (digest) write({ ...read(), [key]: digest });
}

/** Asks the sources for new chapters of the followed manga that have not been checked lately. */
export async function checkSeries(followed: LibraryManga[], sources: InstalledSource[], signal: AbortSignal): Promise<void> {
  const known = read();
  const keys = new Set(followed.map(mangaKey));
  if (Object.keys(known).some((key) => !keys.has(key))) {
    write(Object.fromEntries(Object.entries(known).filter(([key]) => keys.has(key))));
  }

  const checkedAt = (manga: LibraryManga) => known[mangaKey(manga)]?.checkedAt ?? 0;
  const pending = followed
    .filter((manga) => Date.now() - checkedAt(manga) > CHECK_AGAIN_MS)
    .sort((a, b) => checkedAt(a) - checkedAt(b))
    .slice(0, CHECKS_PER_VISIT);
  const work = async () => {
    for (let manga = pending.shift(); manga && !signal.aborted; manga = pending.shift()) {
      const { sourceKey, mangaId } = manga;
      const source = sources.find((candidate) => candidate.key === sourceKey);
      if (!source) continue;
      try {
        recordSeries(manga, (await apiGetAndStore<MangaResponse>(sourceUrl("manga", source, { id: mangaId }))).chapters);
      } catch {
        // The source did not answer: the next visit asks again.
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_CHECKS }, work));
}
