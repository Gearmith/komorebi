import { describe, expect, it } from "vitest";
import { mangaoniDirectoryUrl, mangaoniSearchUrl, parseMangaoniChapters, parseMangaoniDetail, parseMangaoniList, parseMangaoniPages } from "./mangaoni";
import { SourceError } from "./types";

const BASE = "https://manga-oni.com";

// Trimmed from the site's directory page: lazy covers, title in a <span>.
const DIRECTORY_HTML = `
<div id="article-div">
  <div class="_135yj _2FQAt _2mJki"><a href="https://manga-oni.com/manga/boku-no-hero-academia/" itemprop="url" class="_1A2Dc _38LRT"><div class="_1-8M9 YJV0_"><img src="https://oni.ntr-files.online/public/archivos/default.gif" data-src="https://oni.ntr-files.online/public/archivos/mangas/boku-no-hero-academia/cover.jpg?abc" alt="Boku no Hero Academia" itemprop="image" class="lozad EB2Aw _eoev"><b id="in" class="c0">manga</b></div><div class="_2NNxg"><span class="_1A2Dc _2uHIS">Boku no Hero Academia</span></div> <div class="_2y8kd"> 2014 - Kohei Horikoshi </div> </a> </div>
  <div class="_135yj _2FQAt _2mJki"><a href="https://manga-oni.com/manga/this-doesnt-feel-like-me/" itemprop="url" class="_1A2Dc _38LRT"><div class="_1-8M9 YJV0_"><img src="https://oni.ntr-files.online/public/archivos/default.gif" data-src="https://oni.ntr-files.online/public/archivos/mangas/this-doesnt-feel-like-me/cover.jpg?abc" alt="This doesn&#039;t feel like me" itemprop="image" class="lozad EB2Aw _eoev"></div></a> </div>
</div>
<nav class="paginacion"><a href="https://manga-oni.com/directorio?filtro=visitas&orden=desc&p=1">1</a><a href="https://manga-oni.com/directorio?filtro=visitas&orden=desc&p=3">3</a><a href="https://manga-oni.com/directorio?filtro=visitas&orden=desc&p=479">479</a></nav>`;

// Trimmed from the site's search page: covers load directly, title in a link.
const SEARCH_HTML = `
<div id="article-div"> <h3 class="carousel t"><span class="icon-search"></span> one piece - Resultados de la búsqueda</h3>
  <div class="_135yj _2FQAt _2mJki"><a href="https://manga-oni.com/manga/one-piece/" itemprop="url" class="_1A2Dc _38LRT"> <div class="_1-8M9 YJV0_"><img src="https://oni.ntr-files.online/public/archivos/mangas/one-piece/cover.jpg?1782517608" alt="One Piece" itemprop="image" class="EB2Aw _eoev"></div></a> <div class="_2NNxg"><a href="https://manga-oni.com/manga/one-piece/" class="_1A2Dc _2uHIS">One Piece</a></div> <div class="_8MJIu timeago" datetime=""></div> </div>
  <div class="_135yj _2FQAt _2mJki"><a href="https://manga-oni.com/manga/one-piece-full-color/" itemprop="url" class="_1A2Dc _38LRT"> <div class="_1-8M9 YJV0_"><img src="https://oni.ntr-files.online/public/archivos/mangas/one-piece-full-color/cover.jpg?1584150630" alt="One Piece (Full Color)" itemprop="image" class="EB2Aw _eoev"></div></a> </div>
</div>`;

// Pager of a search with more results, as the site writes it.
const SEARCH_PAGER_HTML = `<nav><ul class="pagination"><li class="page-item"><a class="page-link" href="https://manga-oni.com/buscar?q=one%20piece&amp;p=2">2</a></li><li class="page-item"><a class="page-link" href="https://manga-oni.com/buscar?q=one%20piece&amp;p=2" rel="next" aria-label="Siguiente &raquo;">&rsaquo;</a></li></ul></nav>`;

const MANGA_HTML = `
<article class="manga post hentry"> <header class="entry-header"> <h1 class="post-title"> <a data-id="42" class="ajp" href="https://manga-oni.com/manga/one-piece/">One Piece</a> </h1>
<div id="categ"> <a title="Clic para ver más mangas de Acción" href="#">Acción</a><a title="Clic para ver más mangas de Aventura" href="#">Aventura</a></div></header>
<a href="#"><img src="https://oni.ntr-files.online/public/archivos/mangas/one-piece/cover.jpg?1782517608"></a>
<div id="info-i"> <strong>Ranking:</strong> <span id="ranking" class="estado">#8</span><br> <strong>Autor:</strong> Eiichirō Oda <br><strong>Fecha:</strong> 1997<br><strong>Estado:</strong> <span id="desarrollo" class="estado">En desarrollo</span> <br></div>
<div id="sinopsis"> <h3>Sinopsis</h3> La serie habla sobre un chico llamado Monkey D. Luffy.
Quiere ser el &quot;Rey de los Piratas&quot;. </div>
<div id="c_list" style="min-height: 330px;">
  <a href="https://manga-oni.com/lector/one-piece/834552/" class=""><div class="entry-title"><span class="timeago" data-user="Zoom" data-num="1201" datetime="2026-12-04 01:06:34"></span><h3 class="entry-title-h2">Capítulo 1201 — Shuri</h3></div></a>
  <a href="https://manga-oni.com/lector/one-piece/832299/" class=""><div class="entry-title"><span class="timeago" data-user="Zoom" data-num="1200.5" datetime="2026-11-27 14:50:00"></span><h3 class="entry-title-h2">Capítulo 1200.5 — Extra</h3></div></a>
  <a href="https://manga-oni.com/lector/one-piece/80/" class=""><div class="entry-title"><span class="timeago" data-user="" data-num="" datetime=""></span><h3 class="entry-title-h2">Capítulo 1 — Romance Dawn</h3></div></a>
</div></article>`;

/** The site ships a chapter's pages as base64 of `<directory>||<JSON file names>||`. */
function chapterHtml(payload: string): string {
  return `<script> var unicap = '${Buffer.from(payload).toString("base64")}'; </script>`;
}

describe("parseMangaoniList", () => {
  it("reads the directory, preferring the lazy cover over its placeholder", () => {
    const list = parseMangaoniList(DIRECTORY_HTML, BASE, 2);

    expect(list.items).toEqual([
      {
        id: "/manga/boku-no-hero-academia/",
        title: "Boku no Hero Academia",
        coverUrl: "https://oni.ntr-files.online/public/archivos/mangas/boku-no-hero-academia/cover.jpg?abc",
      },
      {
        id: "/manga/this-doesnt-feel-like-me/",
        title: "This doesn't feel like me",
        coverUrl: "https://oni.ntr-files.online/public/archivos/mangas/this-doesnt-feel-like-me/cover.jpg?abc",
      },
    ]);
  });

  it("knows there is a next page only when the pager links to it", () => {
    expect(parseMangaoniList(DIRECTORY_HTML, BASE, 2).hasNextPage).toBe(true);
    expect(parseMangaoniList(DIRECTORY_HTML, BASE, 479).hasNextPage).toBe(false);
  });

  it("sees the next page of a search", () => {
    const html = SEARCH_HTML + SEARCH_PAGER_HTML;

    expect(parseMangaoniList(html, BASE, 1).hasNextPage).toBe(true);
    expect(parseMangaoniList(html, BASE, 2).hasNextPage).toBe(false);
  });

  it("reads search results once each, without a next page when the pager is absent", () => {
    const list = parseMangaoniList(SEARCH_HTML, BASE, 1);

    expect(list.items.map((item) => [item.id, item.title])).toEqual([
      ["/manga/one-piece/", "One Piece"],
      ["/manga/one-piece-full-color/", "One Piece (Full Color)"],
    ]);
    expect(list.items[0].coverUrl).toBe("https://oni.ntr-files.online/public/archivos/mangas/one-piece/cover.jpg?1782517608");
    expect(list.hasNextPage).toBe(false);
  });

  it("returns an empty list for a page without manga", () => {
    expect(parseMangaoniList("<div id='article-div'></div>", BASE, 1)).toEqual({ items: [], hasNextPage: false });
  });
});

describe("mangaoniDirectoryUrl", () => {
  const source = { baseUrl: BASE, lang: "es" };
  const query = (...args: Parameters<typeof mangaoniDirectoryUrl>) => Object.fromEntries(new URL(mangaoniDirectoryUrl(...args)).searchParams);

  it("lists everything without filters", () => {
    expect(query(source, "popular", 2)).toMatchObject({ genero: "false", estado: "false", filtro: "visitas", p: "2" });
    expect(query(source, "latest", 1)).toMatchObject({ genero: "false", estado: "false", filtro: "id", p: "1" });
  });

  it("filters by genre and by status, together or apart", () => {
    expect(query(source, "popular", 1, { genre: "3", status: "finished" })).toMatchObject({ genero: "3", estado: "0" });
    expect(query(source, "popular", 1, { status: "ongoing" })).toMatchObject({ genero: "false", estado: "1" });
  });

  it("ignores a genre the site does not have", () => {
    expect(query(source, "popular", 1, { genre: "999" })).toMatchObject({ genero: "false" });
  });
});

describe("mangaoniSearchUrl", () => {
  it("asks for the text and the page", () => {
    expect(mangaoniSearchUrl({ baseUrl: BASE, lang: "es" }, "one piece", 1)).toBe("https://manga-oni.com/buscar?q=one+piece&p=1");
    expect(mangaoniSearchUrl({ baseUrl: "https://manga-oni.com/", lang: "es" }, "ñandú & co", 3)).toBe(
      "https://manga-oni.com/buscar?q=%C3%B1and%C3%BA+%26+co&p=3",
    );
  });
});

describe("parseMangaoniDetail", () => {
  it("reads title, cover, author, status, genres and synopsis", () => {
    expect(parseMangaoniDetail(MANGA_HTML, "/manga/one-piece/", BASE)).toEqual({
      id: "/manga/one-piece/",
      title: "One Piece",
      coverUrl: "https://oni.ntr-files.online/public/archivos/mangas/one-piece/cover.jpg?1782517608",
      description: 'La serie habla sobre un chico llamado Monkey D. Luffy. Quiere ser el "Rey de los Piratas".',
      status: "En desarrollo",
      author: "Eiichirō Oda",
      genres: ["Acción", "Aventura"],
      url: "https://manga-oni.com/manga/one-piece/",
    });
  });

  it("reads the status of a finished manga", () => {
    const finished = MANGA_HTML.replace('<span id="desarrollo" class="estado">En desarrollo</span>', '<span id="finalizado" class="estado">Finalizado</span>');

    expect(parseMangaoniDetail(finished, "/manga/one-piece/", BASE).status).toBe("Finalizado");
  });

  it("fails as not found when the page has no manga", () => {
    expect(() => parseMangaoniDetail("<h1>Página no encontrada</h1>", "/manga/nope/", BASE)).toThrow(SourceError);
  });
});

describe("parseMangaoniChapters", () => {
  it("lists chapters newest first with number, uploader and date", () => {
    expect(parseMangaoniChapters(MANGA_HTML, BASE)).toEqual([
      { id: "/lector/one-piece/834552/", name: "Capítulo 1201 — Shuri", number: 1201, scanlator: "Zoom", date: "2026-12-04" },
      { id: "/lector/one-piece/832299/", name: "Capítulo 1200.5 — Extra", number: 1200.5, scanlator: "Zoom", date: "2026-11-27" },
      { id: "/lector/one-piece/80/", name: "Capítulo 1 — Romance Dawn", number: 1, scanlator: "", date: "" },
    ]);
  });
});

describe("parseMangaoniPages", () => {
  it("decodes the page list of a chapter", () => {
    const html = chapterHtml('https://oni.ntr-files.online/public/archivos/mangas/one-piece/834552/||["001.webp?up=20261213211943","002.webp?up=20261213211943"]||');

    expect(parseMangaoniPages(html)).toEqual([
      "https://oni.ntr-files.online/public/archivos/mangas/one-piece/834552/001.webp?up=20261213211943",
      "https://oni.ntr-files.online/public/archivos/mangas/one-piece/834552/002.webp?up=20261213211943",
    ]);
  });

  it("keeps a page that is already a full address", () => {
    const html = chapterHtml('https://oni.ntr-files.online/dir/||["https://other.example/a.jpg","b.jpg"]||');

    expect(parseMangaoniPages(html)).toEqual(["https://other.example/a.jpg", "https://oni.ntr-files.online/dir/b.jpg"]);
  });

  it.each([
    ["a page without the list", "<html><body>Capítulo</body></html>"],
    ["a list that is not base64 of the expected form", "<script> var unicap = '!!!not-base64!!!'; </script>"],
    ["file names that are not JSON", chapterHtml("https://oni.ntr-files.online/dir/||not json||")],
    ["a directory that is not a web address", chapterHtml('javascript:alert(1)||["a.jpg"]||')],
    ["a directory that is not a valid address", chapterHtml('http://||["a.jpg"]||')],
    ["a file name that is not a valid address", chapterHtml('https://oni.ntr-files.online/dir/||["http://["]||')],
  ])("fails to parse %s", (_name, html) => {
    expect(() => parseMangaoniPages(html)).toThrow(SourceError);
  });
});
