"use client";

import { useSyncExternalStore } from "react";
import { parseLibraryState } from "@/core/library/library";
import { mergeLibraries, sameLibrary } from "@/core/library/merge";
import type { LibraryState } from "@/core/library/types";
import { getLibrary, isLibraryStored, replaceLibrary, subscribeLibrary } from "@/features/library/store";

/*
 * Keeps the library of this device and its copy in the cloud the same. The
 * device always works on its own library; this joins both when the app opens,
 * a while after a change and when the app is left.
 */
const AGREED_KEY = "komorebi:copy:v1";
/** Each page read is a change: they travel together. */
const AFTER_CHANGE_MS = 45_000;
/** Each time another device writes first, the join starts again. */
const MAX_ATTEMPTS = 4;

/** `off` when the deployment has no database. */
export type CopyStatus = { state: "unknown" | "off" | "failed" } | { state: "saved"; at: number };

/** What the device and the copy had the last time they agreed. */
interface Agreed {
  revision: number;
  library: LibraryState;
}

type CopyAnswer = { enabled: false } | { enabled: true; unchanged: true; revision: number } | { enabled: true; unchanged?: undefined; state: unknown; revision: number };

const UNKNOWN: CopyStatus = { state: "unknown" };
const listeners = new Set<() => void>();
let status: CopyStatus = UNKNOWN;

function setStatus(next: CopyStatus): void {
  status = next;
  for (const listener of listeners) listener();
}

export function useCopyStatus(): CopyStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
    () => UNKNOWN,
  );
}

function readAgreed(): Agreed | null {
  // A device that lost its library did not remove what was in it.
  if (!isLibraryStored()) return null;
  try {
    const stored = JSON.parse(window.localStorage.getItem(AGREED_KEY) ?? "") as Agreed;
    return { revision: Number(stored.revision) || 0, library: parseLibraryState(stored.library) };
  } catch {
    return null;
  }
}

function writeAgreed(agreed: Agreed): void {
  try {
    window.localStorage.setItem(AGREED_KEY, JSON.stringify(agreed));
  } catch {
    // Storage full: the older agreement stays, and the next join takes longer.
  }
}

/** Joins both libraries. */
async function join(): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const agreed = readAgreed();
    const response = await fetch(`/api/library?revision=${agreed?.revision ?? 0}`);
    if (!response.ok) throw new Error(`The copy answered ${response.status}`);
    const answer = (await response.json()) as CopyAnswer;
    if (!answer.enabled) return setStatus({ state: "off" });

    const remote = answer.unchanged ? agreed!.library : answer.state ? parseLibraryState(answer.state) : null;
    const local = getLibrary();
    const merged = remote ? mergeLibraries(agreed?.library ?? null, local, remote) : local;
    // The library first: an agreement with more than the library has would read as things removed here.
    if (!sameLibrary(merged, local) && !replaceLibrary(merged)) throw new Error("The device did not store the library");

    let { revision } = answer;
    if (!remote || !sameLibrary(merged, remote)) {
      const written = await fetch("/api/library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: merged, revision }),
      });
      if (written.status === 409) continue;
      if (!written.ok) throw new Error(`The copy answered ${written.status}`);
      ({ revision } = (await written.json()) as { revision: number });
    }
    if (revision !== agreed?.revision && isLibraryStored()) writeAgreed({ revision, library: merged });
    return setStatus({ state: "saved", at: Date.now() });
  }
  throw new Error("Other devices kept writing first");
}

let joining: Promise<void> | null = null;

async function joinInTurn(): Promise<void> {
  try {
    await (navigator.locks ? navigator.locks.request("komorebi-copy", join) : join());
  } catch {
    setStatus({ state: "failed" });
  }
}

export function syncCopy(): Promise<void> {
  // One tab at a time: two would share one agreement.
  const current = joining ?? joinInTurn().finally(() => {
    joining = null;
  });
  joining = current;
  return current;
}

/** Starts keeping the copy. @returns how to stop. */
export function keepCopy(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sync = () => {
    clearTimeout(timer);
    timer = undefined;
    if (status.state !== "off") void syncCopy();
  };
  const onVisibility = () => sync();
  const unsubscribe = subscribeLibrary(() => {
    if (status.state !== "off") timer ??= setTimeout(sync, AFTER_CHANGE_MS);
  });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", sync);
  sync();
  return () => {
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", sync);
  };
}
