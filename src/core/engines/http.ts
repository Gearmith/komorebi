import { resolvePublicTarget, UnsafeUrlError, type PublicTarget } from "../security/safe-url";
import { pinnedFetch } from "./pinned-fetch";
import { SourceError } from "./types";

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * Honest client name for APIs that reject a spoofed browser User-Agent
 * (MangaDex answers 403 to browser User-Agents sent by non-browsers).
 */
export const APP_USER_AGENT = "Komorebi/1.0 (personal manga reader)";

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 5;
const CHALLENGE_MARKERS = /Just a moment\.\.\.|cf-chl-|challenge-platform|Attention Required! \| Cloudflare/;

export interface RequestOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  referer?: string;
  timeoutMs?: number;
}

/**
 * Requests a public URL the way a browser would. Every hop, redirects
 * included, is validated against private network addresses, and the
 * connection goes to the validated address. Network failures are retried once,
 * on a new connection: a site may have closed every open one.
 *
 * @throws {SourceError} classified as `unsafe-url`, `timeout` or `network`.
 */
export async function request(url: string, options: RequestOptions = {}): Promise<Response> {
  try {
    return await requestOnce(url, options, false);
  } catch (error) {
    if (error instanceof SourceError && error.kind === "network") return requestOnce(url, options, true);
    throw error;
  }
}

async function requestOnce(url: string, options: RequestOptions, freshConnection: boolean): Promise<Response> {
  const signal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  let currentUrl = url;
  let method = options.method ?? "GET";
  let body = options.body;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const { url: target, addresses } = await toPublicTarget(currentUrl);
    let response: Response;
    try {
      response = await pinnedFetch(target, addresses, {
        method,
        body,
        signal,
        freshConnection,
        headers: {
          "User-Agent": BROWSER_USER_AGENT,
          Accept: "*/*",
          "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
          ...(options.referer ? { Referer: options.referer } : {}),
          ...options.headers,
        },
      });
    } catch (error) {
      if (signal.aborted) throw new SourceError("timeout", `The source took too long to answer (${target.host})`);
      throw new SourceError("network", `Could not reach the source (${target.host}): ${(error as Error).message}`);
    }

    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return response;

    await response.body?.cancel();
    currentUrl = new URL(location, target).href;
    if (response.status !== 307 && response.status !== 308) {
      method = "GET";
      body = undefined;
    }
  }
  throw new SourceError("network", "The source redirected too many times");
}

async function toPublicTarget(url: string): Promise<PublicTarget> {
  try {
    return await resolvePublicTarget(url);
  } catch (error) {
    if (error instanceof UnsafeUrlError) throw new SourceError("unsafe-url", error.message);
    throw error;
  }
}

/** Documents being fetched right now, by address and options. */
const inFlight = new Map<string, Promise<string>>();

/**
 * Fetches a text document and fails on any non-success status. Identical
 * requests made at the same time share one download: several engines read the
 * manga and its chapters from the same page.
 *
 * @throws {SourceError} `blocked` when the site answers with a bot challenge,
 * `not-found` on 404, `http` on any other error status.
 */
export function getText(url: string, options: RequestOptions = {}): Promise<string> {
  if ((options.method ?? "GET") !== "GET") return fetchText(url, options);
  const key = JSON.stringify([url, options]);
  let pending = inFlight.get(key);
  if (!pending) {
    pending = fetchText(url, options).finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  return pending;
}

async function fetchText(url: string, options: RequestOptions): Promise<string> {
  const response = await request(url, options);
  const text = await response.text();
  if (response.ok) return text;

  const host = new URL(url).host;
  const isChallenge =
    response.headers.get("cf-mitigated") === "challenge" ||
    ((response.status === 403 || response.status === 503) && CHALLENGE_MARKERS.test(text.slice(0, 8000)));
  if (isChallenge) {
    throw new SourceError("blocked", `${host} blocks automated requests (bot protection)`, response.status);
  }
  if (response.status === 404) throw new SourceError("not-found", `${host} answered 404 (not found)`, 404);
  throw new SourceError("http", `${host} answered with status ${response.status}`, response.status);
}

/** Fetches and parses a JSON document. See {@link getText} for failures. */
export async function getJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const text = await getText(url, { ...options, headers: { Accept: "application/json", ...options.headers } });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SourceError("parse", `${new URL(url).host} returned an unexpected response`);
  }
}

/** Headers an image host expects, derived from the source's referer. */
export function imageRequestHeaders(referer: string | undefined): Record<string, string> {
  const headers: Record<string, string> = { Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5" };
  if (!referer) return headers;
  headers.Referer = referer;
  if (new URL(referer).hostname.endsWith("mangadex.org")) headers["User-Agent"] = APP_USER_AGENT;
  return headers;
}
