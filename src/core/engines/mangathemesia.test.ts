import { describe, expect, it } from "vitest";
import {
  parseThemesiaChapters,
  parseThemesiaDetail,
  parseThemesiaList,
  parseThemesiaPages,
} from "./mangathemesia";

const BASE = "https://site.example";

const LIST_HTML = `
<div class="listupd">
  <div class="bs"><div class="bsx"><a href="https://site.example/manga/nano-machine/" title="Nano Machine">
    <div class="limit"><img src="https://site.example/wp-content/uploads/nano.jpg" class="ts-post-image"></div>
    <div class="bigor"><div class="tt"> Nano Machine </div></div></a></div></div>
  <div class="bs"><div class="bsx"><a href="/manga/omniscient/">
    <div class="limit"><img data-src="//cdn.example/omni.jpg" src="data:image/svg+xml,x"></div>
    <div class="bigor"><div class="tt">Omniscient Reader</div></div></a></div></div>
</div>
<div class="hpage"><a class="r" href="?page=2&order=popular">Next</a></div>`;

const DETAIL_HTML = `
<div class="thumb"><img src="https://site.example/wp-content/uploads/nano-full.jpg"></div>
<h1 class="entry-title">Nano Machine</h1>
<div class="tsinfo">
  <div class="imptdt">Status <i>Ongoing</i></div>
  <div class="imptdt">Author <i>Hanjung Wolya</i></div>
</div>
<span class="mgen"><a href="#">Action</a> <a href="#">Murim</a></span>
<div class="entry-content entry-content-single" itemprop="description"><p>Nano machines in Murim.</p></div>`;

const CHAPTERS_HTML = `
<div id="chapterlist"><ul>
  <li data-num="12"><div class="chbox"><div class="eph-num"><a href="https://site.example/nano-machine-chapter-12/">
    <span class="chapternum">Chapter 12</span><span class="chapterdate">June 1, 2024</span></a></div></div></li>
  <li data-num="11.5"><div class="chbox"><div class="eph-num"><a href="https://site.example/nano-machine-chapter-11-5/">
    <span class="chapternum">Chapter 11.5</span><span class="chapterdate">May 20, 2024</span></a></div></div></li>
</ul></div>`;

describe("parseThemesiaList", () => {
  it("maps cards, resolves protocol-relative covers and detects the next page", () => {
    const list = parseThemesiaList(LIST_HTML, BASE);

    expect(list.items).toEqual([
      { id: "/manga/nano-machine/", title: "Nano Machine", coverUrl: "https://site.example/wp-content/uploads/nano.jpg" },
      { id: "/manga/omniscient/", title: "Omniscient Reader", coverUrl: "https://cdn.example/omni.jpg" },
    ]);
    expect(list.hasNextPage).toBe(true);
  });
});

describe("parseThemesiaDetail", () => {
  it("maps title, cover, description, status, author and genres", () => {
    expect(parseThemesiaDetail(DETAIL_HTML, "/manga/nano-machine/", BASE)).toEqual({
      id: "/manga/nano-machine/",
      title: "Nano Machine",
      coverUrl: "https://site.example/wp-content/uploads/nano-full.jpg",
      description: "Nano machines in Murim.",
      status: "Ongoing",
      author: "Hanjung Wolya",
      genres: ["Action", "Murim"],
      url: "https://site.example/manga/nano-machine/",
    });
  });
});

describe("parseThemesiaChapters", () => {
  it("maps chapters in site order with number and date", () => {
    expect(parseThemesiaChapters(CHAPTERS_HTML, BASE)).toEqual([
      { id: "/nano-machine-chapter-12/", name: "Chapter 12", number: 12, scanlator: "", date: "June 1, 2024" },
      { id: "/nano-machine-chapter-11-5/", name: "Chapter 11.5", number: 11.5, scanlator: "", date: "May 20, 2024" },
    ]);
  });
});

describe("parseThemesiaPages", () => {
  it("prefers the reader script image list", () => {
    const html = `<div id="readerarea"><img src="https://cdn.example/placeholder.jpg"></div>
<script>ts_reader.run({"post_id":1,"sources":[{"source":"Server 1","images":["https:\\/\\/cdn.example\\/n\\/1.jpg","https:\\/\\/cdn.example\\/n\\/2.jpg"]}],"lazyload":true});</script>`;

    expect(parseThemesiaPages(html, BASE)).toEqual(["https://cdn.example/n/1.jpg", "https://cdn.example/n/2.jpg"]);
  });

  it("falls back to the reader area images", () => {
    const html = `<div id="readerarea"><img data-src="https://cdn.example/n/1.jpg" src="data:image/gif;base64,x"><img src="/uploads/2.jpg"></div>`;

    expect(parseThemesiaPages(html, BASE)).toEqual(["https://cdn.example/n/1.jpg", "https://site.example/uploads/2.jpg"]);
  });

  it("fails when the chapter has no pages", () => {
    expect(() => parseThemesiaPages("<html></html>", BASE)).toThrow(/no pages/i);
  });
});
