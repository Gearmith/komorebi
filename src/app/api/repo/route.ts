import { decodeRepositoryIndex } from "@/core/catalog/keiyoushi-index";
import { ProtobufError } from "@/core/catalog/protobuf";
import { request } from "@/core/engines/http";
import { errorResponse, handle, jsonResponse, requiredParam } from "@/server/api";

const MAX_INDEX_BYTES = 8 * 1024 * 1024;

/** GET /api/repo?url= — downloads and decodes a Keiyoushi-format `index.pb`. */
export function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const url = requiredParam(new URL(req.url).searchParams, "url");
    const response = await request(url);
    if (!response.ok) return errorResponse("http", `The repository answered with status ${response.status}`);

    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > MAX_INDEX_BYTES) return errorResponse("parse", "The repository index is too large");
    try {
      return jsonResponse(decodeRepositoryIndex(bytes), 3600);
    } catch (error) {
      if (error instanceof ProtobufError) {
        return errorResponse("parse", "The address does not point to a source repository index (index.pb)");
      }
      throw error;
    }
  });
}
