import { detectEngine } from "@/core/engines/detect";
import { handle, jsonResponse, sourceContext } from "@/server/api";

/** GET /api/source/detect?base=&lang= — finds the engine able to read a source. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => jsonResponse(await detectEngine(sourceContext(new URL(req.url).searchParams)), 600));
}
