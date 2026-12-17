import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Thrown when a URL must not be fetched by the server. */
export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export type HostResolver = (hostname: string) => Promise<string[]>;

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

/**
 * Parses a URL and rejects anything the server must never request: non-HTTP
 * schemes, embedded credentials, and loopback, private or link-local hosts.
 * This check is synchronous and does not resolve DNS; use
 * {@link assertPublicUrl} before an actual request.
 */
export function parsePublicHttpUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UnsafeUrlError("The address is not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https addresses are allowed");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("Addresses with credentials are not allowed");
  }

  const host = bareHostname(url);
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeUrlError("Private network addresses are not allowed");
    return url;
  }
  if (host === "localhost" || !host.includes(".") || BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new UnsafeUrlError("Local network names are not allowed");
  }
  return url;
}

/** A URL that may be requested, with the addresses its connection must use. */
export interface PublicTarget {
  url: URL;
  /** Addresses that passed the check. Connecting anywhere else skips the check. */
  addresses: string[];
}

/**
 * Validates a URL like {@link parsePublicHttpUrl} and also resolves its host,
 * rejecting names that point to a private address.
 *
 * The caller must connect to the returned addresses and must not resolve the
 * name again: a second lookup can answer differently (DNS rebinding).
 */
export async function resolvePublicTarget(input: string, resolve: HostResolver = resolveHost): Promise<PublicTarget> {
  const url = parsePublicHttpUrl(input);
  const host = bareHostname(url);
  if (isIP(host)) return { url, addresses: [host] };

  let addresses: string[];
  try {
    addresses = await resolve(host);
  } catch {
    throw new UnsafeUrlError(`The host ${host} could not be resolved`);
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new UnsafeUrlError("The host resolves to a private network address");
  }
  return { url, addresses };
}

/** Like {@link resolvePublicTarget}, for callers that only need the verdict. */
export async function assertPublicUrl(input: string, resolve: HostResolver = resolveHost): Promise<URL> {
  return (await resolvePublicTarget(input, resolve)).url;
}

async function resolveHost(hostname: string): Promise<string[]> {
  const records = await lookup(hostname, { all: true });
  return records.map((record) => record.address);
}

function bareHostname(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return isPrivateIpv4(address.split(".").map(Number));
  if (version === 6) return isPrivateIpv6(address);
  return true;
}

function isPrivateIpv4([a, b, c]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIpv6(address: string): boolean {
  const groups = expandIpv6(address);
  if (!groups) return true;

  // Forms that carry an IPv4 address are judged by that address.
  const embeddedIpv4 = embeddedIpv4Groups(groups);
  if (embeddedIpv4) {
    const [high, low] = embeddedIpv4;
    return isPrivateIpv4([high >> 8, high & 0xff, low >> 8, low & 0xff]);
  }

  const isUnspecifiedOrLoopback = groups.slice(0, 7).every((group) => group === 0) && groups[7] <= 1;
  const isUniqueLocal = (groups[0] & 0xfe00) === 0xfc00;
  const isLinkLocal = (groups[0] & 0xffc0) === 0xfe80;
  const isSiteLocal = (groups[0] & 0xffc0) === 0xfec0;
  const isMulticast = (groups[0] & 0xff00) === 0xff00;
  return isUnspecifiedOrLoopback || isUniqueLocal || isLinkLocal || isSiteLocal || isMulticast;
}

/** The two groups holding an IPv4 address inside an IPv6 one, when the form has one. */
function embeddedIpv4Groups(groups: number[]): [number, number] | null {
  const leadingZeros = (count: number) => groups.slice(0, count).every((group) => group === 0);
  const isMapped = leadingZeros(5) && groups[5] === 0xffff; // ::ffff:a.b.c.d
  const isCompatible = leadingZeros(6) && (groups[6] !== 0 || groups[7] > 1); // ::a.b.c.d (deprecated)
  const isNat64 = groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 6).every((group) => group === 0); // 64:ff9b::/96
  if (isMapped || isCompatible || isNat64) return [groups[6], groups[7]];
  if (groups[0] === 0x2002) return [groups[1], groups[2]]; // 6to4, 2002:a.b.c.d::/48
  return null;
}

/** Expands an IPv6 address into its eight 16-bit groups. */
function expandIpv6(address: string): number[] | null {
  let text = address.split("%")[0];
  const dotted = text.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(1).map(Number);
    text = text.replace(dotted[0], `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`);
  }
  const [head, tail] = text.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const missing = 8 - headGroups.length - tailGroups.length;
  if (text.includes("::") ? missing < 0 : missing !== 0) return null;
  const groups = [...headGroups, ...Array<string>(Math.max(missing, 0)).fill("0"), ...tailGroups].map((group) =>
    Number.parseInt(group, 16),
  );
  return groups.length === 8 && groups.every((group) => Number.isInteger(group)) ? groups : null;
}
