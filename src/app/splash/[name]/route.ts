import { LAUNCH_BACKGROUND, LAUNCH_MARK_SIZE, LAUNCH_SCREENS } from "@/core/brand/launch-screens";
import { markPng, pngResponse } from "@/server/brand-images";

export function generateStaticParams() {
  return LAUNCH_SCREENS.map(({ name }) => ({ name }));
}

/** GET /splash/<width>x<height>-<theme>.png — iOS launch image, drawn at build time. */
export async function GET(_request: Request, { params }: RouteContext<"/splash/[name]">): Promise<Response> {
  const { name } = await params;
  const screen = LAUNCH_SCREENS.find((candidate) => candidate.name === name);
  if (!screen) return new Response(null, { status: 404 });
  return pngResponse(
    await markPng({ ...screen, markSize: LAUNCH_MARK_SIZE * screen.ratio, background: LAUNCH_BACKGROUND[screen.theme] }),
  );
}
