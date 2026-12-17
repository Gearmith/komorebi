import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodeRepositoryIndex } from "./keiyoushi-index";
import { ProtoWriter } from "./proto-writer";

const BIG_SOURCE_ID = 2499283573021220255n; // above Number.MAX_SAFE_INTEGER

function buildIndex(): Uint8Array {
  return new ProtoWriter()
    .string(1, "Keiyoushi")
    .string(2, "KEI")
    .string(3, "fingerprint")
    .message(4, (links) => links.string(1, "https://keiyoushi.github.io").string(2, "https://discord.example"))
    .string(5, "https://example.org/icon.png")
    .varint(77, 5) // unknown field: must be skipped
    .message(101, (list) =>
      list
        .message(1, (ext) =>
          ext
            .string(1, "Tachiyomi: MangaDex")
            .string(2, "eu.kanade.tachiyomi.extension.all.mangadex")
            .message(3, (files) =>
              files
                .string(1, "https://example.org/apk/mangadex.apk")
                .string(2, "https://example.org/icon/mangadex.png")
                .string(501, "https://example.org/jar/mangadex.jar"),
            )
            .string(4, "1.4")
            .varint(5, 201)
            .string(6, "1.4.201")
            .varint(7, 2)
            .message(8, (src) =>
              src.varint(1, BIG_SOURCE_ID).string(2, "MangaDex").string(3, "es").string(4, "https://mangadex.org"),
            )
            .message(8, (src) =>
              src.varint(1, -5n).string(2, "MangaDex").string(3, "en").string(4, "https://mangadex.org"),
            ),
        )
        .message(1, (ext) =>
          ext
            .string(1, "Tachiyomi: InManga")
            .string(2, "eu.kanade.tachiyomi.extension.es.inmanga")
            .varint(7, 3)
            .message(8, (src) => src.varint(1, 9).string(2, "InManga").string(3, "es").string(4, "https://inmanga.com")),
        ),
    )
    .finish();
}

describe("decodeRepositoryIndex", () => {
  it("decodes repository metadata and flattens every source with its extension data", () => {
    const index = decodeRepositoryIndex(buildIndex());

    expect(index.name).toBe("Keiyoushi");
    expect(index.shortName).toBe("KEI");
    expect(index.website).toBe("https://keiyoushi.github.io");
    expect(index.iconUrl).toBe("https://example.org/icon.png");
    expect(index.sources).toHaveLength(3);
    expect(index.sources[0]).toEqual({
      id: BIG_SOURCE_ID.toString(),
      name: "MangaDex",
      lang: "es",
      baseUrl: "https://mangadex.org",
      rating: "mixed",
      extensionName: "MangaDex",
      pkg: "eu.kanade.tachiyomi.extension.all.mangadex",
      iconUrl: "https://example.org/icon/mangadex.png",
      version: "1.4.201",
    });
    expect(index.sources[2].rating).toBe("adult");
    expect(index.sources[2].extensionName).toBe("InManga");
  });

  it("keeps 64-bit source ids exact, including negative ones", () => {
    const index = decodeRepositoryIndex(buildIndex());

    expect(index.sources[0].id).toBe("2499283573021220255");
    expect(index.sources[1].id).toBe("-5");
  });

  it("maps the content rating enum and treats an unknown value as mixed", () => {
    const build = (rating: number) =>
      new ProtoWriter()
        .string(1, "Repo")
        .message(101, (list) =>
          list.message(1, (ext) =>
            ext.string(1, "Ext").varint(7, rating).message(8, (src) => src.varint(1, 1).string(2, "S")),
          ),
        )
        .finish();

    expect(decodeRepositoryIndex(build(1)).sources[0].rating).toBe("safe");
    expect(decodeRepositoryIndex(build(2)).sources[0].rating).toBe("mixed");
    expect(decodeRepositoryIndex(build(3)).sources[0].rating).toBe("adult");
    expect(decodeRepositoryIndex(build(9)).sources[0].rating).toBe("mixed");
  });

  it("accepts a gzip-compressed payload", () => {
    const index = decodeRepositoryIndex(gzipSync(buildIndex()));

    expect(index.name).toBe("Keiyoushi");
    expect(index.sources).toHaveLength(3);
  });

  it("rejects a truncated payload instead of returning partial data", () => {
    const bytes = buildIndex();

    expect(() => decodeRepositoryIndex(bytes.slice(0, bytes.length - 7))).toThrow(/truncated/i);
  });

  it("rejects a payload that is not a repository index", () => {
    expect(() => decodeRepositoryIndex(new TextEncoder().encode("<html>Not found</html>"))).toThrow();
  });
});
