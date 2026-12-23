import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyLibrary, toggleFavorite } from "@/core/library/library";
import type { LibraryState } from "@/core/library/types";
import { COPY_KEY, STORAGE_KEY } from "./theme";

const favorite = (id: string, state = emptyLibrary()) => toggleFavorite(state, { sourceKey: "s", mangaId: id, title: id, coverUrl: "c", imageReferer: "r" }, 1);
const EPOCH = "00000000-0000-4000-8000-000000000000";

let storage: Map<string, string>;
let copy: { state: LibraryState; epoch: string; revision: number };

/** The app as it starts: nothing in memory, only what the device stored. */
async function open() {
  vi.resetModules();
  return import("./cloud-copy");
}

const titles = (state: LibraryState) => state.favorites.map((entry) => entry.title);
const onDevice = () => titles(JSON.parse(storage.get(STORAGE_KEY)!) as LibraryState);

beforeEach(() => {
  storage = new Map();
  copy = { state: favorite("x"), epoch: EPOCH, revision: 1 };
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
  });
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      copy = { ...copy, state: (JSON.parse(init.body as string) as { state: LibraryState }).state, revision: copy.revision + 1 };
      return Response.json({ epoch: copy.epoch, revision: copy.revision });
    }
    const unchanged = url.endsWith(`epoch=${EPOCH}&revision=${copy.revision}`);
    return Response.json(unchanged ? { enabled: true, unchanged } : { enabled: true, ...copy });
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("syncCopy", () => {
  it("brings the copy to a new device", async () => {
    await (await open()).syncCopy();
    expect(onDevice()).toEqual(["x"]);
  });

  it.each([
    ["lost", () => storage.delete(STORAGE_KEY)],
    ["damaged", () => storage.set(STORAGE_KEY, "{")],
  ])("brings back a library that the device has %s, and leaves the copy whole", async (_, lose) => {
    await (await open()).syncCopy();
    expect(storage.has(COPY_KEY)).toBe(true);
    lose();
    await (await open()).syncCopy();
    expect(onDevice()).toEqual(["x"]);
    expect(titles(copy.state)).toEqual(["x"]);
  });

  it("does so too when something is saved before the copy answers", async () => {
    await (await open()).syncCopy();
    storage.delete(STORAGE_KEY);
    const { syncCopy } = await open();
    const { updateLibrary } = await import("@/features/library/store");
    updateLibrary((state) => favorite("y", state));
    await syncCopy();
    expect(onDevice().toSorted()).toEqual(["x", "y"]);
    expect(titles(copy.state).toSorted()).toEqual(["x", "y"]);
  });
});
