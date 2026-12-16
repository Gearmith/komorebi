import { engineParam, handle, jsonResponse, requiredParam, sourceContext } from "@/server/api";

/** GET /api/source/pages?engine=&base=&lang=&chapter= — page image addresses of a chapter. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const engine = engineParam(params);
    const source = sourceContext(params);
    const pages = await engine.pages(source, requiredParam(params, "chapter"));
    return jsonResponse({ pages, imageReferer: engine.imageReferer(source) }, 300);
  });
}
