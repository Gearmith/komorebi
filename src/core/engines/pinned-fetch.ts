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
}

/*
 * Much shorter than a whole request may take. An address that never accepts
 * the connection (a dead server, or the block address some DNS filters answer
 * with) then fails early, and the caller can resolve the name again.
 */
const CONNECT_TIMEOUT_MS = 5_000;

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
    const transport = url.protocol === "https:" ? https : http;
    const outgoing = transport.request(
      url,
      {
        method: init.method,
        headers: {
          ...init.headers,
          "Accept-Encoding": "gzip, deflate, br",
          ...(init.method === "POST" ? { "Content-Length": String(Buffer.byteLength(init.body ?? "")) } : {}),
        },
        lookup: pinnedLookup(addresses),
        signal: init.signal,
        // One connection per request: a pooled socket could outlive the check that allowed it.
        agent: false,
      },
      (incoming) => {
        try {
          resolve(toResponse(incoming));
        } catch (error) {
          incoming.destroy();
          reject(error);
        }
      },
    );
    outgoing.on("error", reject);
    outgoing.on("socket", (socket) => {
      const connectTimer = setTimeout(
        () => outgoing.destroy(new Error(`connect timeout (${addresses.join(", ")})`)),
        init.connectTimeoutMs ?? CONNECT_TIMEOUT_MS,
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
