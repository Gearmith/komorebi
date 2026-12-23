import { mangaoniEngine as engine } from "@/core/engines/mangaoni";
import { parseFilter } from "@/core/source/filters";
import { SOURCE } from "@/core/source/source";
import { handle, jsonResponse, pageParam } from "@/server/api";

/** GET /api/source/browse?kind=popular|latest&page=&genre=&status= */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const kind = params.get("kind") === "latest" ? "latest" : "popular";
    const list = await engine.browse(SOURCE, kind, pageParam(params), parseFilter(params));
    return jsonResponse({ ...list, imageReferer: engine.imageReferer(SOURCE) }, 600);
  });
}
