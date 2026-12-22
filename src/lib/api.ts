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
    throw new ApiError("offline", "The request did not leave the device");
  }
  if (response.status === 401) {
    // The page may come from the device, so reloading it would not ask for the password.
    const here = window.location.pathname + window.location.search;
    window.location.replace(`/login?${new URLSearchParams({ next: here })}`);
    throw new ApiError("unauthorized", "The session ended");
  }
  const body = (await response.json().catch(() => null)) as { error?: { kind: string; message: string } } | null;
  if (!response.ok || !body) {
    throw new ApiError(body?.error?.kind ?? "http", body?.error?.message ?? "The request failed");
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

/** A cover at its original size. `cover` tells the service worker to keep it, unlike a chapter page. */
export function fullCoverUrl(url: string, referer: string): string {
  return url ? withParams("/api/img", { u: url, r: referer, cover: 1 }) : "";
}

const ERROR_MESSAGES: Record<string, string> = {
  offline: "Parece que no hay conexión. Revísala e inténtalo de nuevo.",
  unauthorized: "Tu sesión terminó. Vuelve a entrar.",
  blocked: "Este sitio bloquea los lectores automáticos por ahora. Inténtalo más tarde o usa otra fuente.",
  timeout: "La fuente tardó demasiado en responder. Inténtalo de nuevo.",
  network: "No se pudo conectar con la fuente. Inténtalo de nuevo.",
  http: "La fuente respondió con un error. Inténtalo más tarde.",
  "not-found": "La fuente ya no tiene este contenido.",
  parse: "La respuesta no tiene el formato esperado. Puede que el sitio haya cambiado.",
  "unsafe-url": "Esa dirección no se puede usar. Revisa que sea un sitio público con https://",
  "bad-request": "La dirección no es válida. Revísala e inténtalo de nuevo.",
};

/** User-facing explanation for an API failure. The API's own message is for developers. */
export function describeError(error: unknown): string {
  return (error instanceof ApiError && ERROR_MESSAGES[error.kind]) || "Algo salió mal. Inténtalo de nuevo.";
}
