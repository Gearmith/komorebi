import { connection } from "next/server";
import { parsePublicHttpUrl } from "@/core/security/safe-url";
import { errorResponse } from "@/server/api";
import { canSendNotices, deleteSubscription, saveSubscription } from "@/server/push";
import { databaseFailure } from "@/server/supabase";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/push — whether this deployment sends notices, and the key a device subscribes with. */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json(canSendNotices() ? { enabled: true, publicKey: process.env.VAPID_PUBLIC_KEY } : { enabled: false }, { headers: NO_STORE });
}

function httpsEndpoint(value: unknown): string | null {
  try {
    const url = parsePublicHttpUrl(String(value));
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** POST /api/push — a device asks for notices, with the subscription its browser made. */
export async function POST(request: Request): Promise<Response> {
  if (!canSendNotices()) return errorResponse("not-found", "This deployment does not send notices");
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const endpoint = httpsEndpoint(body?.endpoint);
  const { p256dh, auth } = body?.keys ?? {};
  if (!endpoint || typeof p256dh !== "string" || typeof auth !== "string") return errorResponse("bad-request", "The body is not a push subscription");
  try {
    await saveSubscription({ endpoint, keys: { p256dh, auth } });
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}

/** DELETE /api/push { endpoint } — a device stops its notices. */
export async function DELETE(request: Request): Promise<Response> {
  if (!canSendNotices()) return errorResponse("not-found", "This deployment does not send notices");
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  const endpoint = httpsEndpoint(body?.endpoint);
  if (!endpoint) return errorResponse("bad-request", 'Missing "endpoint"');
  try {
    await deleteSubscription(endpoint);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return databaseFailure(error);
  }
}
