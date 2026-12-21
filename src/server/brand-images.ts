import { cacheLife } from "next/cache";
import sharp from "sharp";
import { markSvg } from "@/core/brand/launch-screens";

/** Corner radius of the mark, in its 64-unit drawing. */
const ROUNDED = 14;

interface MarkImage {
  width: number;
  height: number;
  markSize: number;
  /** Transparent when missing. */
  background?: string;
  /** Without rounded corners. */
  square?: boolean;
}

/** Draws the app mark centered on a canvas. */
export async function markPng({ width, height, markSize, background, square = false }: MarkImage): Promise<Uint8Array<ArrayBuffer>> {
  // The drawing never changes, so the build makes it once and serves it as a file.
  "use cache";
  cacheLife("max");
  // Density renders the drawing at its final size instead of enlarging pixels.
  const mark = await sharp(Buffer.from(markSvg(square ? 0 : ROUNDED)), { density: (72 * markSize) / 64 })
    .resize(markSize, markSize)
    .png()
    .toBuffer();
  const png = await sharp({ create: { width, height, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ palette: true })
    .toBuffer();
  return new Uint8Array(png);
}

export function pngResponse(png: Uint8Array<ArrayBuffer>): Response {
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800" } });
}
