import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { readLimited, shrinkCover } from "./cover";

function picture(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: "#b4532a" } }).jpeg().toBuffer();
}

describe("shrinkCover", () => {
  it("returns a WebP of the requested width, keeping the proportion", async () => {
    const result = await sharp(await shrinkCover(await picture(1000, 1500), 400) as Uint8Array).metadata();
    expect(result).toMatchObject({ format: "webp", width: 400, height: 600 });
  });

  it("does not enlarge a small cover", async () => {
    const result = await sharp(await shrinkCover(await picture(200, 300), 400) as Uint8Array).metadata();
    expect(result.width).toBe(200);
  });

  it("returns null for bytes that are not a picture", async () => {
    expect(await shrinkCover(new TextEncoder().encode("<html>"), 400)).toBeNull();
  });
});

describe("readLimited", () => {
  const stream = () => new Response("12345").body as ReadableStream<Uint8Array>;

  it("reads a body within the limit", async () => {
    expect(new TextDecoder().decode((await readLimited(stream(), 5)) ?? undefined)).toBe("12345");
  });

  it("refuses a body over the limit", async () => {
    expect(await readLimited(stream(), 4)).toBeNull();
  });
});
