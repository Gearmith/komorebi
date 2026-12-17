import { describe, expect, it } from "vitest";
import { assertPublicUrl, resolvePublicTarget, parsePublicHttpUrl, UnsafeUrlError } from "./safe-url";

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

describe("IPv6 forms that carry an IPv4 address", () => {
  it.each([
    ["IPv4-compatible loopback", "http://[::127.0.0.1]/"],
    ["NAT64 loopback", "http://[64:ff9b::7f00:1]/"],
    ["NAT64 private", "http://[64:ff9b::10.0.0.1]/"],
    ["6to4 loopback", "http://[2002:7f00:1::]/"],
    ["6to4 private", "http://[2002:c0a8:101::1]/"],
    ["site-local", "http://[fec0::1]/"],
  ])("rejects %s", (_name, url) => {
    expect(() => parsePublicHttpUrl(url)).toThrow(UnsafeUrlError);
  });

  it("keeps the same forms when they carry a public address", () => {
    expect(parsePublicHttpUrl("http://[64:ff9b::808:808]/").hostname).toBe("[64:ff9b::808:808]");
    expect(parsePublicHttpUrl("http://[2002:808:808::1]/").hostname).toBe("[2002:808:808::1]");
  });
});

describe("resolvePublicTarget", () => {
  it("returns the validated addresses the connection must use", async () => {
    const target = await resolvePublicTarget("https://manga.example/path", async () => ["93.184.216.34", "2606:2800:220:1::1"]);

    expect(target.url.href).toBe("https://manga.example/path");
    expect(target.addresses).toEqual(["93.184.216.34", "2606:2800:220:1::1"]);
  });

  it("uses an IP literal as its own address without resolving", async () => {
    const target = await resolvePublicTarget("http://[2606:4700::1111]:8080/", async () => {
      throw new Error("must not resolve");
    });

    expect(target.addresses).toEqual(["2606:4700::1111"]);
  });

  it("rejects a name that resolves to a private address", async () => {
    await expect(resolvePublicTarget("https://manga.example/", async () => ["93.184.216.34", "10.0.0.5"])).rejects.toThrow(UnsafeUrlError);
  });
});
