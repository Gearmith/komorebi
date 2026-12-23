import { mangaoniEngine as engine } from "@/core/engines/mangaoni";
import { SOURCE } from "@/core/source/source";
import { handle, jsonResponse, pageParam } from "@/server/api";

/** GET /api/source/browse?kind=popular|latest&page= */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const kind = params.get("kind") === "latest" ? "latest" : "popular";
    const list = await engine.browse(SOURCE, kind, pageParam(params));
    return jsonResponse({ ...list, imageReferer: engine.imageReferer(SOURCE) }, 600);
  });
}
