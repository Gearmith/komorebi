import { describe, expect, it } from "vitest";
import { parseInmangaChapters, parseInmangaDetail, parseInmangaList, parseInmangaPages } from "./inmanga";

const SEARCH_HTML = `
<div><a href="/ver/manga/One-Piece/dfc7ecb5-e9b3-4aa5-a61b-a498993cd935" class="manga-result">
<h4 class="m0 list-group-item ellipsed-text"><em class="fa"></em> One Piece</h4>
<img data-src="https://cdn1.intomanga.com/i/m/dfc7ecb5/t/o/dfc7ecb5.jpg" src="../content/img/loading-gear.gif">
</a></div>`;

const DETAIL_HTML = `
<div class="col-md-3"><div class="panel widget"><div class="panel-body"><img src="https://cdn1.intomanga.com/i/m/guid-1/t/o/guid-1.jpg"></div>
<span>Estado</span><a class="list-group-item">En emisión</a></div></div>
<div class="col-md-9"><h1>One Piece</h1><div class="panel-body">La historia de Luffy &amp; su tripulación en busca del tesoro.</div></div>`;

describe("parseInmangaList", () => {
  it("maps search results to slug__guid ids", () => {
    const list = parseInmangaList(SEARCH_HTML, 24);

    expect(list.items).toEqual([
      {
        id: "One-Piece__dfc7ecb5-e9b3-4aa5-a61b-a498993cd935",
        title: "One Piece",
        coverUrl: "https://cdn1.intomanga.com/i/m/dfc7ecb5/t/o/dfc7ecb5.jpg",
      },
    ]);
    expect(list.hasNextPage).toBe(false);
  });

  it("reports a next page when the page is full", () => {
    expect(parseInmangaList(SEARCH_HTML, 1).hasNextPage).toBe(true);
  });
});

describe("parseInmangaDetail", () => {
  it("maps title, description, status and cover", () => {
    const detail = parseInmangaDetail(DETAIL_HTML, "One-Piece__guid-1");

    expect(detail.title).toBe("One Piece");
    expect(detail.description).toBe("La historia de Luffy & su tripulación en busca del tesoro.");
    expect(detail.status).toBe("En emisión");
    expect(detail.coverUrl).toBe("https://cdn1.intomanga.com/i/m/guid-1/t/o/guid-1.jpg");
    expect(detail.url).toBe("https://inmanga.com/ver/manga/One-Piece/guid-1");
  });

  it("fails when the page has no title", () => {
    expect(() => parseInmangaDetail("<html></html>", "x__y")).toThrow(/not found/i);
  });
});

describe("parseInmangaChapters", () => {
  it("unwraps the JSON-in-JSON payload and sorts newest first", () => {
    const inner = JSON.stringify({
      success: true,
      result: [
        { Number: 1, FriendlyChapterNumber: "01", Identification: "AAA", PagesCount: 56, RegistrationDate: "2016-08-01T21:38:10.0459418" },
        { Number: 1201, FriendlyChapterNumber: "1,201", Identification: "BBB", PagesCount: 18, RegistrationDate: "2026-01-01T00:00:00" },
      ],
    });

    const chapters = parseInmangaChapters(JSON.stringify({ data: inner }));

    expect(chapters).toEqual([
      { id: "BBB", name: "Capítulo 1,201", number: 1201, scanlator: "", date: "2026-01-01" },
      { id: "AAA", name: "Capítulo 01", number: 1, scanlator: "", date: "2016-08-01" },
    ]);
  });

  it("fails when the site reports an unsuccessful response", () => {
    const body = JSON.stringify({ data: JSON.stringify({ success: false }) });

    expect(() => parseInmangaChapters(body)).toThrow();
  });
});

describe("parseInmangaPages", () => {
  it("builds CDN page URLs from the reader controls", () => {
    const html = `
<input type="hidden" value="chap-guid" id="ChapterIdentification" />
<input type="hidden" value="manga-guid" id="MangaIdentification" />
<img alt="X 01" id="page-guid-1" data-pagenumber="1" class="ImageContainer" src="/content/img/loading-gear.gif" />
<img alt="X 01" id="page-guid-2" data-pagenumber="2" class="ImageContainer" src="/content/img/loading-gear.gif" />`;

    expect(parseInmangaPages(html)).toEqual([
      "https://cdn1.intomanga.com/i/m/manga-guid/c/chap-guid/o/page-guid-1.jpg",
      "https://cdn1.intomanga.com/i/m/manga-guid/c/chap-guid/o/page-guid-2.jpg",
    ]);
  });

  it("fails when the reader has no pages", () => {
    expect(() => parseInmangaPages("<html></html>")).toThrow(/no pages/i);
  });
});
