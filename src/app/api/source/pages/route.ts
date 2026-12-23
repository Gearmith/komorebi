import { mangaoniEngine as engine } from "@/core/engines/mangaoni";
import { SOURCE } from "@/core/source/source";
import { handle, jsonResponse, requiredParam } from "@/server/api";

/** The site keeps the addresses of its pages. */
const PAGES_SECONDS = 6 * 60 * 60;

/** GET /api/source/pages?chapter= — page image addresses of a chapter. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const pages = await engine.pages(SOURCE, requiredParam(new URL(req.url).searchParams, "chapter"));
    return jsonResponse({ pages, imageReferer: engine.imageReferer(SOURCE) }, PAGES_SECONDS);
  });
}
