import { describe, expect, it } from "vitest";
import { chapterLabel, formatChapterDate, keepLastWordsTogether, splitChapterName } from "./name";

describe("splitChapterName", () => {
  it("separates the number from the title, which may be a spoiler", () => {
    expect(splitChapterName("Capítulo 114 — 4 de septiembre: parte 13")).toEqual({ label: "Capítulo 114", title: "4 de septiembre: parte 13" });
    expect(splitChapterName("Chapter 12.5: The end")).toEqual({ label: "Chapter 12.5", title: "The end" });
    expect(splitChapterName("Vol. 3 Ch. 20 - Return")).toEqual({ label: "Vol. 3 Ch. 20", title: "Return" });
  });

  it("has no title when the name is only a number", () => {
    expect(splitChapterName("Capítulo 43")).toEqual({ label: "Capítulo 43", title: "" });
  });

  it("treats a name without a number as the label, so the row is never blank", () => {
    expect(splitChapterName("Oneshot")).toEqual({ label: "Oneshot", title: "" });
  });
});

describe("chapterLabel", () => {
  it("uses the number when the source gives one", () => {
    expect(chapterLabel({ name: "Capítulo 7 — Lluvia", number: 7 })).toBe("capítulo 7");
    expect(chapterLabel({ name: "Oneshot", number: null })).toBe("Oneshot");
  });
});

describe("formatChapterDate", () => {
  const now = new Date(2026, 11, 22, 10).getTime();
  it("names the last two days and writes the others in short", () => {
    expect(formatChapterDate("2026-12-22", now)).toBe("Hoy");
    expect(formatChapterDate("2026-12-21", now)).toBe("Ayer");
    expect(formatChapterDate("2026-09-03", now)).toBe("3 sep 2026");
  });

  it("keeps a date it does not understand as the source wrote it", () => {
    expect(formatChapterDate("hace 3 horas", now)).toBe("hace 3 horas");
    expect(formatChapterDate("", now)).toBe("");
  });
});

describe("keepLastWordsTogether", () => {
  it("joins the last two words so a number is never left alone", () => {
    expect(keepLastWordsTogether("4 de septiembre: parte 13")).toBe("4 de septiembre: parte\u00a013");
    expect(keepLastWordsTogether("Oneshot")).toBe("Oneshot");
  });
});
