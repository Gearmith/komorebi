import { connection } from "next/server";
import { parseLibraryState } from "@/core/library/library";
import { errorResponse } from "@/server/api";
import { readLibraryCopy, readLibraryRevision, writeLibraryCopy } from "@/server/library-copy";
import { databaseFailure, hasDatabase } from "@/server/supabase";

const NO_STORE = { "Cache-Control": "no-store" };

function revisionOf(value: unknown): number | null {
  const revision = Number(value);
  return value !== null && Number.isSafeInteger(revision) && revision >= 0 ? revision : null;
}

/** GET /api/library?revision= — the copy in the cloud, or `unchanged` when the device already has that revision. */
export async function GET(request: Request): Promise<Response> {
  await connection();
  if (!hasDatabase()) return Response.json({ enabled: false }, { headers: NO_STORE });
  const seen = revisionOf(new URL(request.url).searchParams.get("revision"));
  try {
    if (seen && (await readLibraryRevision()) === seen) return Response.json({ enabled: true, unchanged: true, revision: seen }, { headers: NO_STORE });
    return Response.json({ enabled: true, ...(await readLibraryCopy()) }, { headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}

/** PUT /api/library { state, revision } — replaces the copy the device saw. 409 when another device wrote first. */
export async function PUT(request: Request): Promise<Response> {
  if (!hasDatabase()) return errorResponse("not-found", "This deployment has no database");
  const body = (await request.json().catch(() => null)) as { state?: unknown; revision?: unknown } | null;
  const seen = revisionOf(body?.revision ?? null);
  let state;
  try {
    state = parseLibraryState(body?.state);
  } catch {
    return errorResponse("bad-request", "The body has no library");
  }
  if (seen === null) return errorResponse("bad-request", 'Missing "revision"');
  try {
    const revision = await writeLibraryCopy(state, seen);
    return revision === null
      ? Response.json({ error: { kind: "conflict", message: "Another device wrote first" } }, { status: 409, headers: NO_STORE })
      : Response.json({ revision }, { headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}
