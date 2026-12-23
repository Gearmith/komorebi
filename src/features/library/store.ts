"use client";

import { useSyncExternalStore } from "react";
import { emptyLibrary, parseLibraryState } from "@/core/library/library";
import type { LibraryState } from "@/core/library/types";
import { STORAGE_KEY } from "@/lib/theme";

/*
 * The library lives in the browser's localStorage, so the app opens and works
 * without a connection. `lib/cloud-copy` keeps a copy in the database, when the
 * deployment has one. This module is the only place that reads or writes the
 * library on the device.
 */

const EMPTY = emptyLibrary();
const listeners = new Set<() => void>();
let cache: LibraryState | null = null;
/** Whether the storage holds the library in `cache`. */
let stored = false;

function read(): LibraryState {
  if (cache) return cache;
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    cache = text ? parseLibraryState(JSON.parse(text)) : EMPTY;
    stored = text !== null;
  } catch {
    stored = false;
    cache = EMPTY;
  }
  return cache;
}

/** Calls the listener after each change, from this tab or another. */
export function subscribeLibrary(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current library. Empty during server rendering and until hydration. */
export function useLibrary(): LibraryState {
  return useSyncExternalStore(subscribeLibrary, read, () => EMPTY);
}

/** `false` during server rendering and hydration, when the library is not loaded yet. */
export function useLibraryReady(): boolean {
  return useSyncExternalStore(
    subscribeLibrary,
    () => true,
    () => false,
  );
}

/** `false` when the device has no library stored, or one that cannot be read. */
export function isLibraryStored(): boolean {
  read();
  return stored;
}

/** Reads the library outside React, for event handlers. */
export function getLibrary(): LibraryState {
  return read();
}

/**
 * Applies a change to the library and persists it.
 *
 * @returns `false` when the browser refused to store the data (storage full
 * or disabled); the change then lasts only until the page is closed.
 */
export function updateLibrary(change: (state: LibraryState) => LibraryState): boolean {
  const next = change(read());
  if (next === cache) return true;
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    stored = true;
  } catch {
    stored = false;
  }
  for (const listener of listeners) listener();
  return stored;
}

export function replaceLibrary(state: LibraryState): boolean {
  return updateLibrary(() => state);
}
