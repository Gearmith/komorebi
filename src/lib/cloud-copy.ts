"use client";

import { useSyncExternalStore } from "react";
import { parseLibraryState } from "@/core/library/library";
import { joinCopy, type Agreed, type CopyAnswer, type CopyVersion } from "@/core/library/join";
import type { LibraryState } from "@/core/library/types";
import { getFreshLibrary, replaceLibrary, subscribeLibrary } from "@/features/library/store";
import { COPY_KEY } from "@/lib/theme";

/*
 * Keeps the library of this device and its copy in the cloud the same. The
 * device always works on its own library; this joins both when the app opens,
 * a while after a change and when the app is left. The rules are in
 * `core/library/join`.
 */
/** Each page read is a change: they travel together. */
const AFTER_CHANGE_MS = 45_000;

/** `off` when the deployment has no database. */
export type CopyStatus = { state: "unknown" | "off" | "failed" } | { state: "saved"; at: number };

type Answer = { enabled: false } | { enabled: true; unchanged: true } | { enabled: true; unchanged?: undefined; state: unknown; epoch: string | null; revision: number };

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
  // First: a device that finds its library gone forgets the agreement too.
  getFreshLibrary();
  try {
    const stored = JSON.parse(window.localStorage.getItem(COPY_KEY) ?? "") as Partial<Agreed>;
    if (typeof stored.epoch !== "string" || typeof stored.revision !== "number") return null;
    return {
      epoch: stored.epoch,
      revision: stored.revision,
      library: parseLibraryState(stored.library),
      ...(stored.sent && { sent: parseLibraryState(stored.sent) }),
    };
  } catch {
    return null;
  }
}

function writeAgreed(agreed: Agreed): void {
  try {
    window.localStorage.setItem(COPY_KEY, JSON.stringify(agreed));
  } catch {
    // Storage full. An old agreement would undo later changes; with none, both sides are joined whole.
    window.localStorage.removeItem(COPY_KEY);
  }
}

class NoDatabase extends Error {}

async function fetchCopy(known: CopyVersion | null): Promise<CopyAnswer> {
  const query = known ? `?${new URLSearchParams({ epoch: known.epoch, revision: String(known.revision) })}` : "";
  const response = await fetch(`/api/library${query}`);
  if (!response.ok) throw new Error(`The copy answered ${response.status}`);
  const answer = (await response.json()) as Answer;
  if (!answer.enabled) throw new NoDatabase();
  if (answer.unchanged) return { unchanged: true };
  const { epoch, revision, state } = answer;
  return epoch === null ? { unchanged: false, version: null, library: null } : { unchanged: false, version: { epoch, revision }, library: parseLibraryState(state) };
}

async function putCopy(state: LibraryState, seen: CopyVersion | null): Promise<CopyVersion | null> {
  const response = await fetch("/api/library", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, epoch: seen?.epoch ?? null, revision: seen?.revision ?? 0 }),
  });
  if (response.status === 409) return null;
  if (!response.ok) throw new Error(`The copy answered ${response.status}`);
  return (await response.json()) as CopyVersion;
}

async function join(): Promise<void> {
  try {
    await joinCopy({ readAgreed, writeAgreed, getLibrary: getFreshLibrary, replaceLibrary, fetchCopy, putCopy });
    setStatus({ state: "saved", at: Date.now() });
  } catch (error) {
    if (!(error instanceof NoDatabase)) throw error;
    setStatus({ state: "off" });
  }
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
