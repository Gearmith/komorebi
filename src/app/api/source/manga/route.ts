import { mangaoniEngine as engine } from "@/core/engines/mangaoni";
import { SOURCE } from "@/core/source/source";
import { handle, jsonResponse, requiredParam } from "@/server/api";

/** GET /api/source/manga?id= — manga detail with its chapters, newest first. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const mangaId = requiredParam(new URL(req.url).searchParams, "id");
    const [manga, chapters] = await Promise.all([engine.manga(SOURCE, mangaId), engine.chapters(SOURCE, mangaId)]);
    return jsonResponse({ manga, chapters, imageReferer: engine.imageReferer(SOURCE) }, 300);
  });
}
