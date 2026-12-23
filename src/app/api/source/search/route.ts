import { mangaoniEngine as engine } from "@/core/engines/mangaoni";
import { SOURCE } from "@/core/source/source";
import { handle, jsonResponse, pageParam, requiredParam } from "@/server/api";

/** GET /api/source/search?q=&page= */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const list = await engine.search(SOURCE, requiredParam(params, "q"), pageParam(params));
    return jsonResponse({ ...list, imageReferer: engine.imageReferer(SOURCE) }, 600);
  });
}
