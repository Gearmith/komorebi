import dns from "node:dns";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { request } from "./http";
import { SourceError } from "./types";

// The safety check resolves names through `node:dns/promises`.
const validationLookup = vi.hoisted(() => vi.fn());
vi.mock("node:dns/promises", () => ({ lookup: validationLookup, default: { lookup: validationLookup } }));

/** Documentation range (TEST-NET-1): public by the rules, routed nowhere. */
const VALIDATED_ADDRESS = "192.0.2.1";

let server: http.Server;
let port: number;
let hits = 0;

beforeAll(async () => {
  server = http.createServer((_req, res) => {
    hits++;
    res.end("INTERNAL-SECRET");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});

afterEach(() => vi.restoreAllMocks());

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

describe("request", () => {
  it("connects only to the address it validated, even if the name resolves elsewhere afterwards", async () => {
    // DNS rebinding: the first answer is public, the next one points inside.
    validationLookup.mockResolvedValue([{ address: VALIDATED_ADDRESS, family: 4 }]);
    vi.spyOn(dns, "lookup").mockImplementation(((_hostname: string, options: unknown, callback?: unknown) => {
      const done = (typeof options === "function" ? options : callback) as (...args: unknown[]) => void;
      const wantsAll = typeof options === "object" && options !== null && (options as { all?: boolean }).all;
      if (wantsAll) done(null, [{ address: "127.0.0.1", family: 4 }]);
      else done(null, "127.0.0.1", 4);
    }) as never);
    hits = 0;

    const attempt = request(`http://rebind.probe.test:${port}/secret`, { timeoutMs: 400 });

    await expect(attempt).rejects.toBeInstanceOf(SourceError);
    expect(hits).toBe(0);
  });

  it("refuses a name that resolves to a private address without connecting", async () => {
    validationLookup.mockResolvedValue([{ address: "127.0.0.1", family: 4 }]);
    hits = 0;

    await expect(request(`http://inside.probe.test:${port}/secret`)).rejects.toMatchObject({ kind: "unsafe-url" });
    expect(hits).toBe(0);
  });
});
