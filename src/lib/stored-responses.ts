"use client";

import useSWR, { preload } from "swr";
import { apiGet } from "./api";
import { forgetSavedChapters } from "./saved-chapters";

/*
 * Last answer of each source request, kept on the device. Sources take
 * seconds to answer; showing the previous answer meanwhile makes a manga the
 * reader has already opened appear at once, and offline too.
 */
const CACHE_NAME = "komorebi-responses-v2";
const MAX_RESPONSES = 80;
const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

/** Cache Storage is missing on plain HTTP and may be refused in private windows. */
async function openCache(): Promise<Cache | null> {
  try {
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function readStored<T>(url: string): Promise<T | null> {
  try {
    const response = await (await openCache())?.match(url);
    return response ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

async function store(url: string, body: unknown): Promise<void> {
  try {
    const cache = await openCache();
    if (!cache) return;
    // Deleting first moves the entry to the end, so the least recent ones are dropped.
    await cache.delete(url);
    await cache.put(url, Response.json(body));
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_RESPONSES)).map((key) => cache.delete(key)));
  } catch {
    // Storage full: the next visit waits for the source again.
  }
}

/** {@link apiGet} that also keeps the answer for the next visit. */
export async function apiGetAndStore<T>(url: string): Promise<T> {
  const body = await apiGet<T>(url);
  void store(url, body);
  return body;
}

/**
 * Loads a source request, showing the stored answer until the fresh one
 * arrives. An error is reported only when there is nothing to show.
 */
export function useStoredApi<T>(url: string | null) {
  const stored = useSWR<T | null>(url && ["stored", url], () => readStored<T>(url as string), SWR_OPTIONS);
  const fresh = useSWR<T>(url, apiGetAndStore, SWR_OPTIONS);
  const data = fresh.data ?? stored.data ?? undefined;
  return {
    data,
    error: data ? undefined : (fresh.error as unknown),
    isLoading: !data && (fresh.isLoading || stored.isLoading),
    retry: () => void fresh.mutate(),
  };
}

/** First answer of a paged request while its fresh version loads. */
export function useStoredAnswer<T>(url: string): T | null {
  return useSWR<T | null>(["stored", url], () => readStored<T>(url), SWR_OPTIONS).data ?? null;
}

/** Requests ahead of time what the reader will most likely open next. */
export function preloadApi<T>(url: string, load: (url: string) => Promise<T>): void {
  // The screen that needs the data makes the request again and reports the failure.
  Promise.resolve(preload(url, load)).catch(() => undefined);
}

/** Forgets everything kept on the device except the library. For signing out. */
export async function clearDeviceCaches(): Promise<void> {
  forgetSavedChapters();
  try {
    await Promise.all((await window.caches.keys()).map((name) => window.caches.delete(name)));
  } catch {
    // Nothing was stored.
  }
}
