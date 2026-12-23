import { describe, expect, it } from "vitest";
import { joinCopy, type Agreed, type CopyVersion } from "./join";
import { emptyLibrary, isChapterRead, isFavorite, setChapterRead, toggleFavorite } from "./library";
import type { LibraryState } from "./types";

const manga = (mangaId: string) => ({ sourceKey: "s", mangaId, title: mangaId, coverUrl: "c", imageReferer: "r" });

class Cloud {
  library: LibraryState | null = null;
  version: CopyVersion | null = null;
  writes = 0;
  private epochs = 0;

  put(library: LibraryState, seen: CopyVersion | null): CopyVersion | null {
    if (seen?.epoch !== this.version?.epoch || seen?.revision !== this.version?.revision) return null;
    this.library = library;
    this.version = { epoch: this.version?.epoch ?? `e${++this.epochs}`, revision: (this.version?.revision ?? 0) + 1 };
    this.writes++;
    return this.version;
  }

  empty() {
    this.library = null;
    this.version = null;
  }
}

type Fault = "refused" | "no answer" | "conflict";

class Device {
  library = emptyLibrary();
  agreed: Agreed | null = null;
  private clock = 0;

  constructor(private readonly cloud: Cloud) {}

  favorite(id: string) {
    this.library = toggleFavorite(this.library, manga(id), ++this.clock);
  }

  mark(chapter: string, read: boolean) {
    this.library = setChapterRead(this.library, manga("m"), chapter, read);
  }

  has(id: string) {
    return isFavorite(this.library, manga(id));
  }

  hasRead(chapter: string) {
    return isChapterRead(this.library, manga("m"), chapter);
  }

  async sync(fault?: Fault) {
    const { cloud } = this;
    let pending = fault;
    await joinCopy({
      readAgreed: () => this.agreed,
      writeAgreed: (agreed) => (this.agreed = agreed),
      getLibrary: () => this.library,
      replaceLibrary: (library) => ((this.library = library), true),
      fetchCopy: async (known) =>
        known && known.epoch === cloud.version?.epoch && known.revision === cloud.version.revision
          ? { unchanged: true }
          : { unchanged: false, version: cloud.version, library: cloud.library },
      putCopy: async (library, seen) => {
        const now = pending;
        pending = undefined;
        if (now === "refused") throw new Error("offline");
        if (now === "conflict") return null;
        const version = cloud.put(library, seen);
        if (now === "no answer") throw new Error("offline");
        return version;
      },
    }).catch((error: Error) => {
      if (error.message !== "offline") throw error;
    });
  }
}

function setUp() {
  const cloud = new Cloud();
  return { cloud, a: new Device(cloud), b: new Device(cloud) };
}

async function agree(...devices: Device[]) {
  for (const device of [...devices, ...devices]) await device.sync();
}

describe("joinCopy", () => {
  it("shares additions and removals, and then writes no more", async () => {
    const { cloud, a, b } = setUp();
    a.favorite("x");
    b.favorite("y");
    await agree(a, b);
    a.favorite("x");
    await agree(a, b);
    expect([a.has("x"), b.has("x"), a.has("y"), b.has("y")]).toEqual([false, false, true, true]);
    const { writes } = cloud;
    await agree(a, b);
    expect(cloud.writes).toBe(writes);
  });

  it.each<Fault>(["refused", "conflict"])("does not bring back what another device removed after a write was %s", async (fault) => {
    const { a, b } = setUp();
    a.favorite("own");
    await agree(a, b);
    b.favorite("x");
    await b.sync();
    a.favorite("new");
    await a.sync(fault);
    b.favorite("x");
    await b.sync();
    await agree(a, b);
    expect([a.has("x"), b.has("x"), b.has("new")]).toEqual([false, false, true]);
  });

  it("keeps a chapter unmarked and marked again on another device after a failed write", async () => {
    const { a, b } = setUp();
    a.mark("c1", true);
    await agree(a, b);
    b.mark("c1", false);
    await b.sync();
    a.favorite("new");
    await a.sync("refused");
    b.mark("c1", true);
    await b.sync();
    await agree(a, b);
    expect([a.hasRead("c1"), b.hasRead("c1")]).toEqual([true, true]);
  });

  it("respects what is undone here when the last write arrived without an answer", async () => {
    const { a, b } = setUp();
    a.mark("c1", true);
    await agree(a, b);
    a.favorite("x");
    a.mark("c1", false);
    await a.sync("no answer");
    a.favorite("x");
    a.mark("c1", true);
    await agree(a, b);
    expect([a.has("x"), b.has("x"), a.hasRead("c1"), b.hasRead("c1")]).toEqual([false, false, true, true]);
  });

  it("removes nothing when the copy goes back to an earlier time", async () => {
    const { cloud, a, b } = setUp();
    a.favorite("old");
    await agree(a, b);
    const backup = { library: cloud.library, version: cloud.version };
    a.favorite("later");
    await agree(a, b);
    Object.assign(cloud, backup);
    await agree(a, b);
    expect([a.has("later"), b.has("later"), a.has("old")]).toEqual([true, true, true]);
  });

  it("removes nothing when the copy is emptied and another device writes first", async () => {
    const { cloud, a, b } = setUp();
    a.favorite("x");
    await agree(a, b);
    cloud.empty();
    const c = new Device(cloud);
    c.favorite("y");
    await c.sync();
    await agree(a, b, c);
    for (const device of [a, b, c]) expect([device.has("x"), device.has("y")]).toEqual([true, true]);
  });
});
