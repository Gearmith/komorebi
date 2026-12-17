import { getEngine } from "@/core/engines/registry";
import { isEngineId, SourceError, type SourceContext, type SourceEngine, type SourceErrorKind } from "@/core/engines/types";
import { parsePublicHttpUrl, UnsafeUrlError } from "@/core/security/safe-url";

/** Error payload every API route returns: `{ error: { kind, message } }`. */
export type ApiErrorKind = SourceErrorKind | "bad-request";

const STATUS_BY_KIND: Record<ApiErrorKind, number> = {
  "bad-request": 400,
  "unsafe-url": 400,
  "not-found": 404,
  timeout: 504,
  blocked: 502,
  http: 502,
  network: 502,
  parse: 502,
};

export class BadRequestError extends Error {}

export function errorResponse(kind: ApiErrorKind, message: string): Response {
  return Response.json({ error: { kind, message } }, { status: STATUS_BY_KIND[kind], headers: { "Cache-Control": "no-store" } });
}

/** Success response cached by the browser and by Vercel's CDN. */
export function jsonResponse(body: unknown, cacheSeconds: number): Response {
  return Response.json(body, {
    headers: { "Cache-Control": `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 4}` },
  });
}

/** Runs a route handler and turns expected failures into error responses. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof BadRequestError) return errorResponse("bad-request", error.message);
    if (error instanceof UnsafeUrlError) return errorResponse("unsafe-url", error.message);
    if (error instanceof SourceError) return errorResponse(error.kind, error.message);
    // Anything else is a bug or a framework signal (Next.js throws to mark a
    // route as dynamic during the build); it must not be swallowed here.
    throw error;
  }
}

export function requiredParam(params: URLSearchParams, name: string): string {
  const value = params.get(name)?.trim();
  if (!value) throw new BadRequestError(`Missing "${name}" parameter`);
  return value;
}

export function pageParam(params: URLSearchParams): number {
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return Number.isInteger(page) && page >= 1 && page <= 500 ? page : 1;
}

/** Reads the source context (`base`, `lang`) every source route receives. */
export function sourceContext(params: URLSearchParams): SourceContext {
  const baseUrl = parsePublicHttpUrl(requiredParam(params, "base")).href.replace(/\/+$/, "");
  return { baseUrl, lang: params.get("lang")?.trim() || "en" };
}

export function engineParam(params: URLSearchParams): SourceEngine {
  const engineId = requiredParam(params, "engine");
  if (!isEngineId(engineId)) throw new BadRequestError(`Unknown engine "${engineId}"`);
  return getEngine(engineId);
}
