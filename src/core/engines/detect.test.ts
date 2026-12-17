import { describe, expect, it } from "vitest";
import { engineForKnownHost, engineFromHtml } from "./detect";

describe("engineForKnownHost", () => {
  it("maps sites that have a dedicated engine", () => {
    expect(engineForKnownHost("https://mangadex.org")).toBe("mangadex");
    expect(engineForKnownHost("https://www.inmanga.com/")).toBe("inmanga");
    expect(engineForKnownHost("https://manga-oni.com")).toBe("mangaoni");
  });

  it("returns null for any other site", () => {
    expect(engineForKnownHost("https://example.com")).toBeNull();
    expect(engineForKnownHost("not a url")).toBeNull();
  });
});

describe("engineFromHtml", () => {
  it("recognises a Madara site by its theme assets", () => {
    const html = `<link rel="stylesheet" href="https://site.example/wp-content/themes/madara/style.css">`;

    expect(engineFromHtml(html, "https://site.example")).toBe("madara");
  });

  it("recognises a MangaThemesia site by its theme markers", () => {
    const html = `<link href="https://site.example/wp-content/themes/mangareader/style.css"><div class="listupd"></div>`;

    expect(engineFromHtml(html, "https://site.example")).toBe("mangathemesia");
  });

  it("does not treat Blogger templates that imitate the theme as supported", () => {
    const html = `<div class="listupd"></div><span class="ts-breadcrumb"></span>`;

    expect(engineFromHtml(html, "https://scan.blogspot.com")).toBeNull();
  });

  it("returns null for an unrelated page", () => {
    expect(engineFromHtml("<html><body>Hello</body></html>", "https://site.example")).toBeNull();
  });
});
