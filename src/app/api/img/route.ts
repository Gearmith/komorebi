import { imageRequestHeaders, request } from "@/core/engines/http";
import { parsePublicHttpUrl } from "@/core/security/safe-url";
import { errorResponse, handle, requiredParam } from "@/server/api";

/*
 * Raster formats only. SVG is refused on purpose: served from this origin it
 * could run scripts with access to the reader's data.
 */
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/avif"];
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/**
 * GET /api/img?u=<image url>&r=<referer> — image proxy. Manga hosts reject
 * requests without their own Referer, so the browser cannot load covers and
 * pages directly.
 */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const url = requiredParam(params, "u");
    const referer = params.get("r") ? parsePublicHttpUrl(params.get("r") as string).href : undefined;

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

    return new Response(upstream.body, {
      headers: {
        "Content-Type": contentType === "image/jpg" ? "image/jpeg" : contentType,
        ...(contentLength ? { "Content-Length": String(contentLength) } : {}),
        "Cache-Control": "public, max-age=604800, s-maxage=2592000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  });
}
