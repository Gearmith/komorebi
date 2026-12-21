import { engineParam, handle, jsonResponse, requiredParam, sourceContext } from "@/server/api";

/** MangaDex hands out page addresses that expire within minutes; the other sites keep theirs. */
const EXPIRING_PAGES_SECONDS = 300;
const STABLE_PAGES_SECONDS = 6 * 60 * 60;

/** GET /api/source/pages?engine=&base=&lang=&chapter= — page image addresses of a chapter. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const engine = engineParam(params);
    const source = sourceContext(params);
    const pages = await engine.pages(source, requiredParam(params, "chapter"));
    return jsonResponse({ pages, imageReferer: engine.imageReferer(source) }, engine.id === "mangadex" ? EXPIRING_PAGES_SECONDS : STABLE_PAGES_SECONDS);
  });
}
