"use client";

import { useSyncExternalStore } from "react";
import { emptyLibrary, parseLibraryState } from "@/core/library/library";
import type { LibraryState } from "@/core/library/types";
import { STORAGE_KEY } from "@/lib/theme";

/*
 * The library lives in the browser's localStorage: the app has no server
 * database, so one deployment serves its owner without any account system.
 * This module is the only place that reads or writes that storage.
 */

const EMPTY = emptyLibrary();
const listeners = new Set<() => void>();
let cache: LibraryState | null = null;

function read(): LibraryState {
  if (cache) return cache;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    cache = stored ? parseLibraryState(JSON.parse(stored)) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function subscribe(listener: () => void): () => void {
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
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** `false` during server rendering and hydration, when the library is not loaded yet. */
export function useLibraryReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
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
  let persisted = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    persisted = false;
  }
  for (const listener of listeners) listener();
  return persisted;
}

export function replaceLibrary(state: LibraryState): boolean {
  return updateLibrary(() => state);
}
