import http from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { attemptTimeoutMs, pinnedFetch, pinnedLookup } from "./pinned-fetch";

interface Seen {
  method?: string;
  url?: string;
  host?: string;
  contentLength?: string;
  body: string;
}

let server: http.Server;
let port: number;
let seen: Seen[] = [];
let clientPorts: (number | undefined)[] = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      seen.push({ method: req.method, url: req.url, host: req.headers.host, contentLength: req.headers["content-length"], body });
      clientPorts.push(req.socket.remotePort);
      if (req.url === "/gzip") {
        const payload = gzipSync("compressed text");
        res.writeHead(200, { "Content-Type": "text/plain", "Content-Encoding": "gzip", "Content-Length": payload.length }).end(payload);
      } else if (req.url === "/redirect") {
        res.writeHead(302, { Location: "/elsewhere" }).end();
      } else if (req.url === "/empty") {
        res.writeHead(204).end();
      } else if (req.url === "/slow") {
        // Never answers; the caller must give up.
      } else {
        res.writeHead(200, { "Content-Type": "text/plain", "X-Probe": "yes" }).end("plain text");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

// `.test` names never resolve, so a response proves the given address was used.
const target = (path: string) => new URL(`http://pinned.test:${port}${path}`);
const init = (overrides: Partial<Parameters<typeof pinnedFetch>[2]> = {}) => ({
  method: "GET" as const,
  headers: {},
  signal: AbortSignal.timeout(3000),
  ...overrides,
});

describe("pinnedLookup", () => {
  it("answers any host name with the validated addresses only", () => {
    const lookup = pinnedLookup(["93.184.216.34", "2606:2800:220:1::1"]);
    const calls: unknown[][] = [];

    lookup("anything.example", { all: true }, (...args: unknown[]) => calls.push(args));
    lookup("anything.example", {}, (...args: unknown[]) => calls.push(args));

    expect(calls[0]).toEqual([
      null,
      [
        { address: "93.184.216.34", family: 4 },
        { address: "2606:2800:220:1::1", family: 6 },
      ],
    ]);
    expect(calls[1]).toEqual([null, "93.184.216.34", 4]);
  });
});

describe("attemptTimeoutMs", () => {
  it("shares the connection time between the addresses", () => {
    expect(attemptTimeoutMs(5000, 1)).toBe(5000);
    expect(attemptTimeoutMs(5000, 2)).toBe(2500);
    expect(attemptTimeoutMs(5000, 4)).toBe(1250);
  });

  it("never drops below a second, which a slow handshake needs", () => {
    // Node's own default is 250 ms: a distant server on a busy link misses it on every address.
    expect(attemptTimeoutMs(5000, 20)).toBe(1000);
    expect(attemptTimeoutMs(300, 2)).toBe(300);
  });
});

describe("pinnedFetch", () => {
  it("names the error code when every address refuses the connection", async () => {
    const closed = http.createServer();
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const closedPort = (closed.address() as AddressInfo).port;
    await new Promise((resolve) => closed.close(resolve));

    const attempt = pinnedFetch(new URL(`http://site.example:${closedPort}/hello`), ["127.0.0.1", "::ffff:127.0.0.1"], init());

    // Node reports several failed addresses together, with an empty message.
    await expect(attempt).rejects.toThrow(/connection failed \(ECONNREFUSED\)/);
  });

  it("connects to the given address and keeps the host name in the request", async () => {
    seen = [];
    const response = await pinnedFetch(target("/hello?x=1"), ["127.0.0.1"], init());

    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.headers.get("x-probe")).toBe("yes");
    expect(await response.text()).toBe("plain text");
    expect(seen).toEqual([{ method: "GET", url: "/hello?x=1", host: `pinned.test:${port}`, contentLength: undefined, body: "" }]);
  });

  it("decodes a compressed body and drops the headers that described the compressed form", async () => {
    const response = await pinnedFetch(target("/gzip"), ["127.0.0.1"], init());

    expect(await response.text()).toBe("compressed text");
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("content-length")).toBeNull();
  });

  it("returns a redirect instead of following it", async () => {
    seen = [];
    const response = await pinnedFetch(target("/redirect"), ["127.0.0.1"], init());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/elsewhere");
    expect(seen.map((request) => request.url)).toEqual(["/redirect"]);
  });

  it("returns a response without a body", async () => {
    const response = await pinnedFetch(target("/empty"), ["127.0.0.1"], init());

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("sends a body with its length", async () => {
    seen = [];
    const response = await pinnedFetch(target("/form"), ["127.0.0.1"], init({ method: "POST", body: "título=ñ", headers: { "Content-Type": "application/x-www-form-urlencoded" } }));

    expect(response.status).toBe(200);
    expect(seen[0]).toMatchObject({ method: "POST", body: "título=ñ", contentLength: String(Buffer.byteLength("título=ñ")) });
  });

  it("declares an empty body on a POST without one", async () => {
    seen = [];
    await pinnedFetch(target("/form"), ["127.0.0.1"], init({ method: "POST" }));

    expect(seen[0]).toMatchObject({ method: "POST", body: "", contentLength: "0" });
  });

  it("gives up on an address that never accepts the connection", async () => {
    // TEST-NET-1 is routed nowhere, like the block addresses some DNS filters answer with.
    const started = Date.now();
    const attempt = pinnedFetch(target("/hello"), ["192.0.2.1"], init({ connectTimeoutMs: 200, signal: AbortSignal.timeout(5000) }));

    await expect(attempt).rejects.toThrow(/connect/i);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("does not count a slow answer as a failed connection", async () => {
    const response = await pinnedFetch(target("/hello"), ["127.0.0.1"], init({ connectTimeoutMs: 200 }));
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(await response.text()).toBe("plain text");
  });

  it("reuses the connection for the next request to the same address", async () => {
    clientPorts = [];
    for (let count = 0; count < 2; count++) await (await pinnedFetch(target("/hello"), ["127.0.0.1"], init())).text();
    expect(clientPorts[1]).toBe(clientPorts[0]);
  });

  it("does not reuse a connection to an address the request does not allow", async () => {
    await (await pinnedFetch(target("/hello"), ["127.0.0.1"], init())).text();
    // Nothing listens on this loopback address: reusing the open connection would answer.
    await expect(pinnedFetch(target("/hello"), ["127.0.0.2"], init())).rejects.toThrow();
  });

  it("rejects when the signal aborts before an answer", async () => {
    await expect(pinnedFetch(target("/slow"), ["127.0.0.1"], init({ signal: AbortSignal.timeout(150) }))).rejects.toThrow();
  });
});
