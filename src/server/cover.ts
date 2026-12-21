import sharp from "sharp";

/** Largest picture worth decoding; a small file can claim a huge size. */
const MAX_PIXELS = 50_000_000;

/**
 * Shrinks a cover to the width it is shown at. Sources serve covers of
 * several hundred kilobytes for a thumbnail.
 *
 * @returns `null` when the picture cannot be decoded.
 */
export async function shrinkCover(bytes: Uint8Array, width: number): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const picture = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
    return new Uint8Array(picture);
  } catch {
    return null;
  }
}

/** Reads a whole body, or returns `null` once it passes the limit. */
export async function readLimited(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Leaving the loop early cancels the stream.
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return new Uint8Array(Buffer.concat(chunks));
}
