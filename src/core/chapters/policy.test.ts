import { describe, expect, it } from "vitest";
import { chaptersToKeep, makeRoom, type SavedChapter } from "./policy";

const newestFirst = ["5", "4", "3", "2", "1"].map((id) => ({ id }));

function saved(mangaKey: string, chapterId: string, bytes: number, savedAt: number): SavedChapter {
  return { mangaKey, chapterId, pagesUrl: `/pages/${mangaKey}/${chapterId}`, images: [], bytes, savedAt };
}

describe("chaptersToKeep", () => {
  it("keeps the current chapter and the next ones, in reading order", () => {
    expect(chaptersToKeep(newestFirst, "2", 2)).toEqual(["2", "3", "4"]);
  });

  it("stops at the newest chapter", () => {
    expect(chaptersToKeep(newestFirst, "5", 3)).toEqual(["5"]);
  });

  it("keeps nothing when saving is off or the chapter is unknown", () => {
    expect(chaptersToKeep(newestFirst, "2", 0)).toEqual([]);
    expect(chaptersToKeep(newestFirst, "missing", 3)).toEqual([]);
  });
});

describe("makeRoom", () => {
  it("drops chapters of the same manga that were left behind", () => {
    const behind = saved("a", "1", 10, 1);
    const other = saved("b", "9", 10, 1);
    expect(makeRoom([behind, saved("a", "2", 10, 2), other], saved("a", "3", 10, 3), ["2", "3"], 100)).toEqual({ fits: true, drop: [behind] });
  });

  it("drops the oldest chapters of other manga to stay within the limit", () => {
    const oldest = saved("b", "1", 40, 1);
    const recent = saved("c", "1", 40, 2);
    expect(makeRoom([recent, oldest], saved("a", "1", 40, 3), ["1"], 100)).toEqual({ fits: true, drop: [oldest] });
  });

  it("does not drop chapters about to be read for one further ahead", () => {
    const current = saved("a", "1", 60, 1);
    expect(makeRoom([current], saved("a", "2", 60, 2), ["1", "2"], 100)).toEqual({ fits: false, drop: [] });
  });

  it("replaces an earlier copy of the same chapter", () => {
    const earlier = saved("a", "1", 60, 1);
    expect(makeRoom([earlier], saved("a", "1", 60, 2), ["1"], 100)).toEqual({ fits: true, drop: [earlier] });
  });
});
