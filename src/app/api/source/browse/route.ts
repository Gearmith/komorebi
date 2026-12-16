import { engineParam, handle, jsonResponse, pageParam, sourceContext } from "@/server/api";

/** GET /api/source/browse?engine=&base=&lang=&kind=popular|latest&page= */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const engine = engineParam(params);
    const source = sourceContext(params);
    const kind = params.get("kind") === "latest" ? "latest" : "popular";
    const list = await engine.browse(source, kind, pageParam(params));
    return jsonResponse({ ...list, imageReferer: engine.imageReferer(source) }, 600);
  });
}
