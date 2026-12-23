/*
 * Single-owner access gate. The deployment is public, but only its owner
 * should use it: one shared password (KOMOREBI_PASSWORD) opens the app.
 *
 * The cookie holds an HMAC of a fixed label keyed with the password, never
 * the password itself. It is stateless: changing the password signs every
 * device out. Uses Web Crypto so it runs in any Next.js runtime.
 */

export const ACCESS_COOKIE = "komorebi_access";
/** Six months; the reader signs in rarely on a personal device. */
export const ACCESS_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

const TOKEN_LABEL = "komorebi-access-v1";
const LOGIN_PATH = "/login";
/** Called by the scheduler, without the cookie. The route asks for its own secret. */
const CRON_PATH = "/api/cron/new-chapters";
const PUBLIC_PATHS = new Set([LOGIN_PATH, "/api/access", "/manifest.webmanifest", "/icon.svg", "/apple-icon", CRON_PATH]);

async function hmacHex(key: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Compares two strings without leaking where they differ through timing. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

/** Cookie value that proves the holder knew the password. */
export function accessToken(password: string): Promise<string> {
  return hmacHex(password, TOKEN_LABEL);
}

export async function isValidAccessToken(token: string, password: string): Promise<boolean> {
  return constantTimeEqual(token, await accessToken(password));
}

/**
 * Checks a submitted password. Both sides are hashed first, so the comparison
 * takes the same time whatever the length of the attempt.
 */
export async function passwordMatches(candidate: string, password: string): Promise<boolean> {
  // The attempt is the message, not the key: an HMAC key cannot be empty.
  const [candidateDigest, passwordDigest] = await Promise.all([hmacHex(TOKEN_LABEL, candidate), hmacHex(TOKEN_LABEL, password)]);
  return constantTimeEqual(candidateDigest, passwordDigest);
}

/** Stand-in origin for resolving a path the way a browser will. */
const APP_ORIGIN = "http://komorebi.invalid";

/**
 * Where to go after signing in. Only paths inside the app are accepted, so a
 * crafted link cannot send the reader to another site.
 *
 * The value is resolved like a browser resolves it, not matched as text:
 * browsers drop tabs and line breaks and read a backslash as `/`, so "/\t/host"
 * becomes "//host", another site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(next, APP_ORIGIN);
  } catch {
    return "/";
  }
  if (url.origin !== APP_ORIGIN || url.pathname === LOGIN_PATH) return "/";
  // Removing a dot segment can leave "//host": "/.//host" is a path here but another site once returned.
  if (url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}

/** Whether an `Authorization` header carries the secret. A missing or empty secret matches nothing. */
export async function bearerMatches(header: string | null, secret: string | undefined): Promise<boolean> {
  const token = /^Bearer (.+)$/.exec(header ?? "")?.[1];
  return Boolean(secret && token && (await passwordMatches(token, secret)));
}

export type AccessDecision = "allow" | "login" | "unauthorized" | "setup-required";

interface AccessRequest {
  /** Configured password; empty or missing means the gate is off. */
  password: string | undefined;
  /** A Vercel deployment is reachable by anyone, unlike a local run. */
  onVercel: boolean;
  pathname: string;
  hasValidToken: boolean;
}

/**
 * Decides what a request may do.
 *
 * Without a password the app is open, which is right for a local run. On
 * Vercel that would publish an open image and scraping proxy, so the app
 * refuses to work there until a password is set.
 */
export function decideAccess({ password, onVercel, pathname, hasValidToken }: AccessRequest): AccessDecision {
  if (!password) return onVercel ? "setup-required" : "allow";
  if (hasValidToken || PUBLIC_PATHS.has(pathname)) return "allow";
  return pathname.startsWith("/api/") ? "unauthorized" : "login";
}
