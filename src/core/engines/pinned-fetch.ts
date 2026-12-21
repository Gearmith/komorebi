import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { Readable, pipeline, type Transform } from "node:stream";
import zlib from "node:zlib";

/*
 * `fetch` resolves a host name by itself when it connects. A name checked a
 * moment earlier can answer with a different address by then (DNS rebinding),
 * so a safety check on the name alone does not bind the connection. This
 * transport connects only to addresses the caller already validated.
 */

export interface PinnedRequestInit {
  method: "GET" | "POST";
  headers: Record<string, string>;
  body?: string;
  signal: AbortSignal;
  /** How long the connection (TCP and TLS) may take. Defaults to {@link CONNECT_TIMEOUT_MS}. */
  connectTimeoutMs?: number;
  /** Opens a new connection instead of reusing one. */
  freshConnection?: boolean;
}

/*
 * Much shorter than a whole request may take. An address that never accepts
 * the connection (a dead server, or the block address some DNS filters answer
 * with) then fails early, and the caller can resolve the name again.
 */
const CONNECT_TIMEOUT_MS = 5_000;

/** Shortest time one address gets to accept the connection. */
const MIN_ATTEMPT_MS = 1_000;

/**
 * Time each address gets before the next one is tried. Node gives each 250 ms
 * by default; a distant server on a busy link misses that on every address,
 * and the request fails although the site is up.
 */
export function attemptTimeoutMs(connectTimeoutMs: number, addressCount: number): number {
  const share = Math.floor(connectTimeoutMs / Math.max(addressCount, 1));
  return Math.min(connectTimeoutMs, Math.max(MIN_ATTEMPT_MS, share));
}

/** How long an idle connection waits for another request to the same site. */
const IDLE_CONNECTION_MS = 4_000;

/*
 * Connections are reused: a page of covers asks one site for dozens of images,
 * and a new TLS handshake for each doubles its time. An open connection stays
 * on the address it was made to, and the pool key holds the addresses, so a
 * request only reuses a connection to an address allowed for it.
 */
class PinnedHttpAgent extends http.Agent {
  override getName(options?: PinnedOptions): string {
    return `${super.getName(options)}:${options?.pinnedTo ?? ""}`;
  }
}
class PinnedHttpsAgent extends https.Agent {
  override getName(options?: PinnedOptions): string {
    return `${super.getName(options)}:${options?.pinnedTo ?? ""}`;
  }
}
type PinnedOptions = https.RequestOptions & {
  /** Allowed addresses, as part of the pool key. */
  pinnedTo?: string;
  // Belongs to the socket; the request passes it on, its type does not list it.
  autoSelectFamilyAttemptTimeout?: number;
};
const POOL = { keepAlive: true, timeout: IDLE_CONNECTION_MS, maxFreeSockets: 16 };
const httpAgent = new PinnedHttpAgent(POOL);
const httpsAgent = new PinnedHttpsAgent(POOL);

/** Statuses that never carry a body; `Response` refuses one for them. */
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

/** A DNS lookup that answers every name with the given addresses and nothing else. */
export function pinnedLookup(addresses: string[]): LookupFunction {
  const records = addresses.map((address) => ({ address, family: isIP(address) }));
  return (_hostname, options, callback) => {
    if (options.all) callback(null, records);
    else callback(null, records[0].address, records[0].family);
  };
}

/**
 * Sends one HTTP request to `url`, connecting to one of `addresses` instead of
 * resolving the host name again. The host name still goes in the `Host`
 * header and in the TLS handshake, so certificates are checked as usual.
 * Redirects are returned, not followed. Compressed bodies are decoded.
 */
export function pinnedFetch(url: URL, addresses: string[], init: PinnedRequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const connectTimeoutMs = init.connectTimeoutMs ?? CONNECT_TIMEOUT_MS;
    const transport = url.protocol === "https:" ? https : http;
    const options: PinnedOptions = {
      method: init.method,
      headers: {
        ...init.headers,
        "Accept-Encoding": "gzip, deflate, br",
        ...(init.method === "POST" ? { "Content-Length": String(Buffer.byteLength(init.body ?? "")) } : {}),
      },
      lookup: pinnedLookup(addresses),
      autoSelectFamilyAttemptTimeout: attemptTimeoutMs(connectTimeoutMs, addresses.length),
      signal: init.signal,
      agent: init.freshConnection ? false : url.protocol === "https:" ? httpsAgent : httpAgent,
      pinnedTo: [...addresses].sort().join(","),
    };
    const outgoing = transport.request(url, options, (incoming) => {
      try {
        resolve(toResponse(incoming));
      } catch (error) {
        incoming.destroy();
        reject(error);
      }
    });
    // When every address fails, Node rejects with an empty message and only a code.
    outgoing.on("error", (error: NodeJS.ErrnoException) =>
      reject(error.message ? error : new Error(`connection failed (${error.code ?? error.name})`, { cause: error })),
    );
    outgoing.on("socket", (socket) => {
      if (outgoing.reusedSocket) return;
      const connectTimer = setTimeout(
        () => outgoing.destroy(new Error(`connect timeout (${addresses.join(", ")})`)),
        connectTimeoutMs,
      );
      socket.once(url.protocol === "https:" ? "secureConnect" : "connect", () => clearTimeout(connectTimer));
      socket.once("close", () => clearTimeout(connectTimer));
    });
    outgoing.end(init.body);
  });
}

function toResponse(incoming: http.IncomingMessage): Response {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined) headers.append(name, item);
  }

  const status = incoming.statusCode ?? 0;
  if (NULL_BODY_STATUSES.has(status)) {
    incoming.resume();
    return new Response(null, { status, headers });
  }

  const decoder = decoderFor(headers.get("content-encoding"));
  if (!decoder) return new Response(Readable.toWeb(incoming) as ReadableStream<Uint8Array>, { status, headers });

  // The remaining headers must describe the decoded body.
  headers.delete("content-encoding");
  headers.delete("content-length");
  // `pipeline` tears both streams down when either one fails or is cancelled.
  pipeline(incoming, decoder, () => undefined);
  return new Response(Readable.toWeb(decoder) as ReadableStream<Uint8Array>, { status, headers });
}

function decoderFor(encoding: string | null): Transform | null {
  switch (encoding?.trim().toLowerCase()) {
    case "gzip":
    case "x-gzip":
      return zlib.createGunzip();
    case "deflate":
      return zlib.createInflate();
    case "br":
      return zlib.createBrotliDecompress();
    default:
      return null;
  }
}
