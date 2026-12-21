import type { Chapter, MangaDetail, MangaList } from "@/core/engines/types";
import type { InstalledSource } from "@/core/library/types";
import { COVER_WIDTH } from "./cover-width";

export type MangaListResponse = MangaList & { imageReferer: string };

export interface MangaResponse {
  manga: MangaDetail;
  chapters: Chapter[];
  imageReferer: string;
}

export interface PagesResponse {
  pages: string[];
  imageReferer: string;
}

/** Failure reported by an API route, with the kind the UI branches on. */
export class ApiError extends Error {
  constructor(
    readonly kind: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** GET a JSON API route. Throws {@link ApiError} on any failure. */
export async function apiGet<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError("network", "You seem to be offline. Check your connection and try again.");
  }
  if (response.status === 401) {
    // The page may come from the device, so reloading it would not ask for the password.
    const here = window.location.pathname + window.location.search;
    window.location.replace(`/login?${new URLSearchParams({ next: here })}`);
    throw new ApiError("unauthorized", "Your session ended. Sign in again.");
  }
  const body = (await response.json().catch(() => null)) as { error?: { kind: string; message: string } } | null;
  if (!response.ok || !body) {
    throw new ApiError(body?.error?.kind ?? "http", body?.error?.message ?? "The request failed. Try again.");
  }
  return body as T;
}

type Params = Record<string, string | number | undefined>;

function withParams(path: string, params: Params): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return `${path}?${query}`;
}

/** Address of a source API route for an installed source. */
export function sourceUrl(
  action: "browse" | "search" | "manga" | "pages",
  source: Pick<InstalledSource, "engine" | "baseUrl" | "lang">,
  params: Params,
): string {
  return withParams(`/api/source/${action}`, { engine: source.engine, base: source.baseUrl, lang: source.lang, ...params });
}

export function detectUrl(source: { baseUrl: string; lang: string }): string {
  return withParams("/api/source/detect", { base: source.baseUrl, lang: source.lang });
}

export function repositoryUrl(url: string): string {
  return withParams("/api/repo", { url });
}

/** Address of an image through the proxy, which adds the Referer its host expects. */
export function imageProxyUrl(url: string, referer: string): string {
  return url ? withParams("/api/img", { u: url, r: referer }) : "";
}

/** Address of a cover through the proxy, shrunk to the size covers are shown at. */
export function coverUrl(url: string, referer: string): string {
  return url ? withParams("/api/img", { u: url, r: referer, w: COVER_WIDTH }) : "";
}

/** User-facing explanation for an API failure. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === "blocked") return "This site blocks automated readers right now. Try again later or use another source.";
    if (error.kind === "timeout") return "The source took too long to answer. Try again.";
    return error.message;
  }
  return "Something went wrong. Try again.";
}
