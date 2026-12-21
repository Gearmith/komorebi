import { APP_ICONS } from "@/core/brand/launch-screens";
import { markPng, pngResponse } from "@/server/brand-images";

export function generateStaticParams() {
  return APP_ICONS.map(({ name }) => ({ name }));
}

/** GET /icons/<name>.png — home-screen icon, drawn at build time. */
export async function GET(_request: Request, { params }: RouteContext<"/icons/[name]">): Promise<Response> {
  const { name } = await params;
  const icon = APP_ICONS.find((candidate) => candidate.name === name);
  if (!icon) return new Response(null, { status: 404 });
  const { size, purpose } = icon;
  return pngResponse(await markPng({ width: size, height: size, markSize: size, square: purpose === "maskable" }));
}
