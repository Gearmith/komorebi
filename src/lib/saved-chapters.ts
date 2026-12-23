"use client";

import { useSyncExternalStore } from "react";
import { makeRoom, SAVED_CHAPTERS_LIMIT_BYTES, type SavedChapter } from "@/core/chapters/policy";
import { apiGet, imageProxyUrl, type PagesResponse } from "./api";

/*
 * Chapters kept on the device for reading without a connection. The files
 * live in Cache Storage, where the service worker finds them; the list of
 * what is saved lives in localStorage. `core/chapters/policy` decides what stays.
 */
const CACHE_NAME = "komorebi-chapters-v2";
const INDEX_KEY = "komorebi:chapters:v2";
/** Few at a time, so the page being read is never delayed. */
const PARALLEL_IMAGES = 3;

const NONE: SavedChapter[] = [];
const listeners = new Set<() => void>();
let index: SavedChapter[] | null = null;

function readIndex(): SavedChapter[] {
  if (index) return index;
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(INDEX_KEY) ?? "[]");
    index = Array.isArray(stored) ? (stored as SavedChapter[]) : NONE;
  } catch {
    index = NONE;
  }
  return index;
}

/** @returns `false` when the browser refused to store the list. */
function writeIndex(next: SavedChapter[]): boolean {
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  index = next;
  for (const listener of listeners) listener();
  return true;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSavedChapters(): SavedChapter[] {
  return useSyncExternalStore(subscribe, readIndex, () => NONE);
}

/** Pages of a chapter: the saved list, or the source's. */
export async function loadPages(pagesUrl: string): Promise<PagesResponse> {
  try {
    const stored = await (await window.caches.open(CACHE_NAME)).match(pagesUrl);
    if (stored) return (await stored.json()) as PagesResponse;
  } catch {
    // No Cache Storage: read from the source.
  }
  return apiGet<PagesResponse>(pagesUrl);
}

interface ChapterToSave {
  mangaKey: string;
  chapterId: string;
  pagesUrl: string;
}

/** Saves run in turn: one that is being cancelled cleans up before the next starts. */
let lastSave: Promise<void> = Promise.resolve();

/** Saves chapters one after another, the nearest first. Stops at the first that fails or does not fit. */
export function saveChapters(chapters: ChapterToSave[], signal: AbortSignal): Promise<void> {
  lastSave = lastSave.then(() => saveInOrder(chapters, signal)).catch(() => undefined);
  return lastSave;
}

async function saveInOrder(chapters: ChapterToSave[], signal: AbortSignal): Promise<void> {
  if (!("caches" in window) || signal.aborted) return;
  const keep = chapters.map((chapter) => chapter.chapterId);
  // Asks the system not to clear the app's data, library included, when space runs low.
  await navigator.storage?.persist?.().catch(() => false);
  for (const chapter of chapters) {
    if (signal.aborted || !(await saveChapter(chapter, keep, signal))) return;
  }
}

async function saveChapter(chapter: ChapterToSave, keep: string[], signal: AbortSignal): Promise<boolean> {
  const cache = await window.caches.open(CACHE_NAME);
  const known = readIndex().find((saved) => saved.pagesUrl === chapter.pagesUrl);
  if (known && (await cache.match(chapter.pagesUrl))) return true;

  let images: string[] = [];
  try {
    const pages = await apiGet<PagesResponse>(chapter.pagesUrl);
    images = pages.pages.map((page) => imageProxyUrl(page, pages.imageReferer));
    const bytes = await storeImages(cache, images, signal);
    const incoming: SavedChapter = { ...chapter, images, bytes, savedAt: Date.now() };
    const { fits, drop } = makeRoom(readIndex(), incoming, keep, SAVED_CHAPTERS_LIMIT_BYTES);
    if (!fits) throw new Error("The chapter does not fit");

    const others = drop.filter((saved) => saved.pagesUrl !== chapter.pagesUrl);
    await Promise.all(others.map((saved) => removeFiles(cache, saved)));
    // The page list goes last: a chapter that has it is complete.
    await cache.put(chapter.pagesUrl, Response.json(pages));
    if (!writeIndex([...readIndex().filter((saved) => !drop.includes(saved)), incoming])) throw new Error("The list was not stored");
    return true;
  } catch {
    // Left the chapter, lost the connection or ran out of space: leave no loose files.
    await removeFiles(cache, { pagesUrl: chapter.pagesUrl, images }).catch(() => undefined);
    return false;
  }
}

async function storeImages(cache: Cache, images: string[], signal: AbortSignal): Promise<number> {
  const pending = [...images];
  let bytes = 0;
  const work = async () => {
    for (let url = pending.shift(); url !== undefined; url = pending.shift()) {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`Image answered ${response.status}`);
      const image = await response.blob();
      bytes += image.size;
      if (bytes > SAVED_CHAPTERS_LIMIT_BYTES) throw new Error("The chapter is too big");
      signal.throwIfAborted();
      await cache.put(url, new Response(image, { headers: response.headers }));
    }
  };
  // All workers settle before the caller cleans up, so none stores a file afterwards.
  const results = await Promise.allSettled(Array.from({ length: PARALLEL_IMAGES }, work));
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
  return bytes;
}

async function removeFiles(cache: Cache, chapter: Pick<SavedChapter, "pagesUrl" | "images">): Promise<void> {
  await Promise.all([chapter.pagesUrl, ...chapter.images].map((url) => cache.delete(url)));
}

/** Clears the list only, for when the files are removed with every other cache. */
export function forgetSavedChapters(): void {
  writeIndex([]);
}

export async function deleteSavedChapters(): Promise<void> {
  await window.caches.delete(CACHE_NAME).catch(() => false);
  forgetSavedChapters();
}
