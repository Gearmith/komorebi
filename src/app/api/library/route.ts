import { connection } from "next/server";
import type { CopyVersion } from "@/core/library/join";
import { parseLibraryState } from "@/core/library/library";
import { errorResponse } from "@/server/api";
import { isCurrent, readLibraryCopy, writeLibraryCopy } from "@/server/library-copy";
import { databaseFailure, hasDatabase } from "@/server/supabase";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function versionOf(epoch: unknown, revision: unknown): CopyVersion | null {
  const number = Number(revision);
  return typeof epoch === "string" && UUID.test(epoch) && Number.isSafeInteger(number) && number > 0 ? { epoch, revision: number } : null;
}

/** GET /api/library?epoch=&revision= — the copy in the cloud, or `unchanged` when the device already has that version. */
export async function GET(request: Request): Promise<Response> {
  await connection();
  if (!hasDatabase()) return Response.json({ enabled: false }, { headers: NO_STORE });
  const params = new URL(request.url).searchParams;
  const seen = versionOf(params.get("epoch"), params.get("revision"));
  try {
    if (seen && (await isCurrent(seen))) return Response.json({ enabled: true, unchanged: true }, { headers: NO_STORE });
    const copy = (await readLibraryCopy()) ?? { state: null, epoch: null, revision: 0 };
    return Response.json({ enabled: true, ...copy }, { headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}

/** PUT /api/library { state, epoch, revision } — replaces the version the device saw; `epoch: null` when there was none. 409 when another device wrote first. */
export async function PUT(request: Request): Promise<Response> {
  if (!hasDatabase()) return errorResponse("not-found", "This deployment has no database");
  const body = (await request.json().catch(() => null)) as { state?: unknown; epoch?: unknown; revision?: unknown } | null;
  let state;
  try {
    state = parseLibraryState(body?.state);
  } catch {
    return errorResponse("bad-request", "The body has no library");
  }
  const seen = versionOf(body?.epoch, body?.revision);
  if (!seen && body?.epoch !== null) return errorResponse("bad-request", "The body does not say which version it replaces");
  try {
    const version = await writeLibraryCopy(state, seen);
    return version
      ? Response.json(version, { headers: NO_STORE })
      : Response.json({ error: { kind: "conflict", message: "Another device wrote first" } }, { status: 409, headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}
