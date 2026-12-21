import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, decideAccess, isValidAccessToken } from "@/core/security/access";

const SETUP_MESSAGE =
  "Komorebi is not set up yet. Add an environment variable named KOMOREBI_PASSWORD to this Vercel project and redeploy. It keeps this deployment private to you.";

/** Access gate: runs before every page and API route. See `core/security/access`. */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const password = process.env.KOMOREBI_PASSWORD;
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  const { pathname, search } = request.nextUrl;

  const decision = decideAccess({
    password,
    onVercel: process.env.VERCEL === "1",
    pathname,
    hasValidToken: Boolean(password && token && (await isValidAccessToken(token, password))),
  });

  if (decision === "allow") return NextResponse.next();
  if (decision === "setup-required") {
    return new NextResponse(SETUP_MESSAGE, { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (decision === "unauthorized") {
    return NextResponse.json(
      { error: { kind: "unauthorized", message: "Sign in to continue." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Build assets, icons, launch images and the service worker carry no private
  // data. The system requests some of them without the access cookie.
  matcher: ["/((?!_next/static|_next/image|icons/|splash/|sw\\.js$).*)"],
};
