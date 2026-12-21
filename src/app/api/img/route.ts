import { imageRequestHeaders, request } from "@/core/engines/http";
import { parsePublicHttpUrl } from "@/core/security/safe-url";
import { COVER_WIDTH } from "@/lib/cover-width";
import { errorResponse, handle, requiredParam } from "@/server/api";
import { readLimited, shrinkCover } from "@/server/cover";

/*
 * Raster formats only. SVG is refused on purpose: served from this origin it
 * could run scripts with access to the reader's data.
 */
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/avif"];
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/**
 * GET /api/img?u=<image url>&r=<referer>[&w=400] — image proxy. Manga hosts reject
 * requests without their own Referer, so the browser cannot load covers and
 * pages directly. `w` shrinks a cover; only the width the app uses is
 * accepted, so nobody can fill the CDN with sizes.
 */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const url = requiredParam(params, "u");
    const referer = params.get("r") ? parsePublicHttpUrl(params.get("r") as string).href : undefined;

    const width = params.get("w");
    if (width !== null && width !== String(COVER_WIDTH)) return errorResponse("bad-request", `Unsupported width "${width}"`);

    const upstream = await request(url, { headers: imageRequestHeaders(referer), timeoutMs: 25_000 });
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      return errorResponse(upstream.status === 404 ? "not-found" : "http", `The image host answered with status ${upstream.status}`);
    }

    const contentType = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const contentLength = Number(upstream.headers.get("content-length") ?? 0);
    if (!ALLOWED_TYPES.includes(contentType) || contentLength > MAX_IMAGE_BYTES) {
      await upstream.body.cancel();
      return errorResponse("parse", "The address did not return a supported image");
    }

    const originalType = contentType === "image/jpg" ? "image/jpeg" : contentType;
    if (width === null) return imageResponse(upstream.body, originalType, contentLength);

    let original: Awaited<ReturnType<typeof readLimited>>;
    try {
      original = await readLimited(upstream.body, MAX_IMAGE_BYTES);
    } catch {
      return errorResponse("network", "The image host stopped answering");
    }
    if (!original) return errorResponse("parse", "The address did not return a supported image");
    const cover = await shrinkCover(original, COVER_WIDTH);
    return cover ? imageResponse(cover, "image/webp", cover.length) : imageResponse(original, originalType, original.length);
  });
}

function imageResponse(body: BodyInit, contentType: string, contentLength: number): Response {
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      ...(contentLength ? { "Content-Length": String(contentLength) } : {}),
      "Cache-Control": "public, max-age=604800, s-maxage=2592000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
