import { describe, expect, it } from "vitest";
import { assertPublicUrl, parsePublicHttpUrl, UnsafeUrlError } from "./safe-url";

describe("parsePublicHttpUrl", () => {
  it("accepts public http and https URLs", () => {
    expect(parsePublicHttpUrl("https://mangadex.org/title/1").hostname).toBe("mangadex.org");
    expect(parsePublicHttpUrl("http://example.com").protocol).toBe("http:");
  });

  it.each([
    "ftp://example.com/file",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "not a url",
    "",
  ])("rejects non-http input %s", (input) => {
    expect(() => parsePublicHttpUrl(input)).toThrow(UnsafeUrlError);
  });

  it.each([
    "http://localhost:3000/",
    "http://app.localhost/",
    "http://printer.local/",
    "http://service.internal/",
    "http://127.0.0.1/",
    "http://10.1.2.3/",
    "http://172.16.0.1/",
    "http://172.31.255.255/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://0.0.0.0/",
    "http://[::1]/",
    "http://[fd00::1]/",
    "http://[fe80::1]/",
    "http://[::ffff:127.0.0.1]/",
  ])("rejects the private or loopback host in %s", (input) => {
    expect(() => parsePublicHttpUrl(input)).toThrow(UnsafeUrlError);
  });

  it("rejects URLs that carry credentials", () => {
    expect(() => parsePublicHttpUrl("https://user:pass@example.com/")).toThrow(UnsafeUrlError);
  });

  it("keeps public addresses that only look private", () => {
    expect(parsePublicHttpUrl("http://172.32.0.1/").hostname).toBe("172.32.0.1");
    expect(parsePublicHttpUrl("http://11.0.0.1/").hostname).toBe("11.0.0.1");
  });
});

describe("assertPublicUrl", () => {
  it("rejects a public name that resolves to a private address", async () => {
    const resolve = async () => ["93.184.216.34", "10.0.0.5"];

    await expect(assertPublicUrl("https://rebind.example.com/", resolve)).rejects.toThrow(UnsafeUrlError);
  });

  it("returns the parsed URL when every resolved address is public", async () => {
    const resolve = async () => ["93.184.216.34"];

    const url = await assertPublicUrl("https://example.com/a?b=1", resolve);

    expect(url.href).toBe("https://example.com/a?b=1");
  });

  it("does not resolve IP literals", async () => {
    const resolve = async () => {
      throw new Error("must not be called");
    };

    const url = await assertPublicUrl("http://93.184.216.34/", resolve);

    expect(url.hostname).toBe("93.184.216.34");
  });
});
