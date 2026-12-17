import { cookies } from "next/headers";
import { ACCESS_COOKIE, ACCESS_COOKIE_MAX_AGE_SECONDS, accessToken, passwordMatches } from "@/core/security/access";

/** Slows down password guessing; the app keeps no state to count attempts. */
const FAILED_ATTEMPT_DELAY_MS = 800;
const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/access — tells the UI whether this deployment asks for a password. */
export function GET(): Response {
  return Response.json({ enabled: Boolean(process.env.KOMOREBI_PASSWORD) }, { headers: NO_STORE });
}

/** POST /api/access { password } — signs in and sets the access cookie. */
export async function POST(request: Request): Promise<Response> {
  const password = process.env.KOMOREBI_PASSWORD;
  if (!password) return Response.json({ ok: true }, { headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const attempt = typeof body?.password === "string" ? body.password : "";
  if (!(await passwordMatches(attempt, password))) {
    await new Promise((resolve) => setTimeout(resolve, FAILED_ATTEMPT_DELAY_MS));
    return Response.json({ error: { kind: "unauthorized", message: "That password is not correct." } }, { status: 401, headers: NO_STORE });
  }

  (await cookies()).set(ACCESS_COOKIE, await accessToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_COOKIE_MAX_AGE_SECONDS,
  });
  return Response.json({ ok: true }, { headers: NO_STORE });
}

/** DELETE /api/access — signs out of this browser. */
export async function DELETE(): Promise<Response> {
  (await cookies()).delete(ACCESS_COOKIE);
  return Response.json({ ok: true }, { headers: NO_STORE });
}
