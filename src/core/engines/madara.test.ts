import { describe, expect, it } from "vitest";
import { parseMadaraChapters, parseMadaraDetail, parseMadaraList, parseMadaraPages } from "./madara";

const BASE = "https://site.example";

const LIST_HTML = `
<div class="c-tabs-item">
  <div class="row c-tabs-item__content">
    <div class="tab-thumb"><a href="https://site.example/manga/solo-leveling/"><img data-src="https://site.example/wp-content/uploads/solo-193x278.jpg" src="data:image/gif;base64,R0lGOD"></a></div>
    <div class="tab-summary"><div class="post-title"><h3 class="h4"><a href="https://site.example/manga/solo-leveling/">Solo Leveling</a></h3></div></div>
  </div>
  <div class="row c-tabs-item__content">
    <div class="tab-thumb"><a href="https://site.example/manga/tower/"><img src="https://site.example/wp-content/uploads/tower.jpg"></a></div>
    <div class="tab-summary"><div class="post-title"><h3 class="h4"><a href="https://site.example/manga/tower/">Tower of God</a></h3></div></div>
  </div>
</div>
<div class="nav-previous float-left"><a href="https://site.example/page/2/?s=&post_type=wp-manga">Older Posts</a></div>`;

const DETAIL_HTML = `
<div class="post-title"><h1><span class="manga-title-badges hot">HOT</span> Solo Leveling </h1></div>
<div class="summary_image"><a href="#"><img data-src="https://site.example/wp-content/uploads/solo.jpg" src="data:image/gif;base64,R0lGOD"></a></div>
<div class="post-content">
  <div class="post-content_item"><div class="summary-heading"><h5>Author(s)</h5></div><div class="summary-content"><div class="author-content"><a href="#">Chugong</a></div></div></div>
  <div class="post-content_item"><div class="summary-heading"><h5>Genre(s)</h5></div><div class="summary-content"><div class="genres-content"><a href="#">Action</a>, <a href="#">Fantasy</a></div></div></div>
</div>
<div class="post-status"><div class="post-content_item"><div class="summary-heading"><h5>Status</h5></div><div class="summary-content"> OnGoing </div></div></div>
<div class="description-summary"><div class="summary__content show-more"><p>The weakest hunter.</p><p>Second line.</p></div></div>
<div id="manga-chapters-holder" data-id="1234"></div>`;

const CHAPTERS_HTML = `
<ul class="main version-chap">
  <li class="wp-manga-chapter"><a href="https://site.example/manga/solo-leveling/chapter-2/"> Chapter 2 - Awakening </a><span class="chapter-release-date"><i>March 2, 2024</i></span></li>
  <li class="wp-manga-chapter"><a href="https://site.example/manga/solo-leveling/chapter-1-5/">Chapter 1.5</a><span class="chapter-release-date"><a href="#" title="2 hours ago" class="c-new-tag"></a></span></li>
</ul>`;

const PAGES_HTML = `
<div class="reading-content">
  <div class="page-break no-gaps"><img id="image-0" data-src="
    https://cdn.example/solo/1.jpg  " src="data:image/gif;base64,R0lGOD" class="wp-manga-chapter-img"></div>
  <div class="page-break no-gaps"><img id="image-1" src="https://cdn.example/solo/2.jpg" class="wp-manga-chapter-img"></div>
</div>`;

describe("parseMadaraList", () => {
  it("maps results to site-relative ids and detects the next page", () => {
    const list = parseMadaraList(LIST_HTML, BASE);

    expect(list.items).toEqual([
      { id: "/manga/solo-leveling/", title: "Solo Leveling", coverUrl: "https://site.example/wp-content/uploads/solo-193x278.jpg" },
      { id: "/manga/tower/", title: "Tower of God", coverUrl: "https://site.example/wp-content/uploads/tower.jpg" },
    ]);
    expect(list.hasNextPage).toBe(true);
  });

  it("returns an empty list without a next page when nothing matches", () => {
    expect(parseMadaraList("<html><body>No results</body></html>", BASE)).toEqual({ items: [], hasNextPage: false });
  });
});

describe("parseMadaraDetail", () => {
  it("maps title without badges, cover, description, author, status and genres", () => {
    const detail = parseMadaraDetail(DETAIL_HTML, "/manga/solo-leveling/", BASE);

    expect(detail).toEqual({
      id: "/manga/solo-leveling/",
      title: "Solo Leveling",
      coverUrl: "https://site.example/wp-content/uploads/solo.jpg",
      description: "The weakest hunter.\nSecond line.",
      status: "OnGoing",
      author: "Chugong",
      genres: ["Action", "Fantasy"],
      url: "https://site.example/manga/solo-leveling/",
    });
  });
});

describe("parseMadaraChapters", () => {
  it("maps chapters in site order with number and date", () => {
    expect(parseMadaraChapters(CHAPTERS_HTML, BASE)).toEqual([
      { id: "/manga/solo-leveling/chapter-2/", name: "Chapter 2 - Awakening", number: 2, scanlator: "", date: "March 2, 2024" },
      { id: "/manga/solo-leveling/chapter-1-5/", name: "Chapter 1.5", number: 1.5, scanlator: "", date: "2 hours ago" },
    ]);
  });
});

describe("parseMadaraPages", () => {
  it("reads lazy-loaded and plain image sources in order", () => {
    expect(parseMadaraPages(PAGES_HTML, BASE)).toEqual(["https://cdn.example/solo/1.jpg", "https://cdn.example/solo/2.jpg"]);
  });

  it("fails with a clear message when the site protects the chapter", () => {
    const html = `<div class="reading-content"><script id="chapter-protector-data">var chapter_data='x';</script></div>`;

    expect(() => parseMadaraPages(html, BASE)).toThrow(/protected/i);
  });

  it("fails when the chapter has no pages", () => {
    expect(() => parseMadaraPages("<html></html>", BASE)).toThrow(/no pages/i);
  });
});
