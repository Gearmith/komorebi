import { engineParam, handle, jsonResponse, pageParam, requiredParam, sourceContext } from "@/server/api";

/** GET /api/source/search?engine=&base=&lang=&q=&page= */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const engine = engineParam(params);
    const source = sourceContext(params);
    const list = await engine.search(source, requiredParam(params, "q"), pageParam(params));
    return jsonResponse({ ...list, imageReferer: engine.imageReferer(source) }, 600);
  });
}
