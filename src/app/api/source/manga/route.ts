import { engineParam, handle, jsonResponse, requiredParam, sourceContext } from "@/server/api";

/** GET /api/source/manga?engine=&base=&lang=&id= — manga detail with its chapters, newest first. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const engine = engineParam(params);
    const source = sourceContext(params);
    const mangaId = requiredParam(params, "id");
    const [manga, chapters] = await Promise.all([engine.manga(source, mangaId), engine.chapters(source, mangaId)]);
    return jsonResponse({ manga, chapters, imageReferer: engine.imageReferer(source) }, 300);
  });
}
