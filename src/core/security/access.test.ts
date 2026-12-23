import { describe, expect, it } from "vitest";
import { accessToken, decideAccess, isValidAccessToken, passwordMatches, safeNextPath, bearerMatches } from "./access";

describe("access token", () => {
  it("is stable for a password and different between passwords", async () => {
    const token = await accessToken("correct horse");

    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(await accessToken("correct horse")).toBe(token);
    expect(await accessToken("other password")).not.toBe(token);
  });

  it("never contains the password", async () => {
    expect(await accessToken("hunter2")).not.toContain("hunter2");
  });

  it("validates only the token of the configured password", async () => {
    const token = await accessToken("correct horse");

    expect(await isValidAccessToken(token, "correct horse")).toBe(true);
    expect(await isValidAccessToken(token, "other password")).toBe(false);
    expect(await isValidAccessToken("", "correct horse")).toBe(false);
    expect(await isValidAccessToken("correct horse", "correct horse")).toBe(false);
    expect(await isValidAccessToken(token.slice(0, -1), "correct horse")).toBe(false);
  });
});

describe("passwordMatches", () => {
  it("accepts only the exact password", async () => {
    expect(await passwordMatches("correct horse", "correct horse")).toBe(true);
    expect(await passwordMatches("correct hors", "correct horse")).toBe(false);
    expect(await passwordMatches("Correct horse", "correct horse")).toBe(false);
    expect(await passwordMatches("", "correct horse")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("keeps a path inside the app", () => {
    expect(safeNextPath("/manga?s=1&m=abc")).toBe("/manga?s=1&m=abc");
    expect(safeNextPath("/")).toBe("/");
  });

  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "manga", "/login", "/login?next=/"])(
    "falls back to the home page for %j",
    (input) => {
      expect(safeNextPath(input)).toBe("/");
    },
  );
});

describe("safeNextPath against disguised external addresses", () => {
  // Browsers drop tabs and line breaks while parsing a URL, which turns "/\t/host" into "//host".
  it.each(["/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/\t\\evil.example"])("never leaves the app for %j", (next) => {
    const origin = "https://komorebi.test";

    expect(new URL(safeNextPath(next), origin).origin).toBe(origin);
    expect(safeNextPath(next)).toBe("/");
  });

  // Removing a dot segment can leave a path that starts with "//".
  it.each([
    "/.//evil.example",
    "/..//evil.example",
    "/a/..//evil.example",
    "/%2e//evil.example",
    "/./\\evil.example",
    "/.\\/evil.example",
    "/login/..//evil.example",
    "/.//\t/evil.example",
  ])("never leaves the app for %j", (next) => {
    const origin = "https://komorebi.test";

    expect(new URL(safeNextPath(next), `${origin}/login`).origin).toBe(origin);
    expect(safeNextPath(next)).toBe("/");
  });

  it("normalizes dot segments of an inner path", () => {
    expect(safeNextPath("/a/../manga?s=1")).toBe("/manga?s=1");
  });

  it("keeps the query and the fragment of an inner path", () => {
    expect(safeNextPath("/read?s=1&m=a&c=b#page-3")).toBe("/read?s=1&m=a&c=b#page-3");
  });
});

describe("decideAccess", () => {
  const base = { password: "correct horse", onVercel: false, pathname: "/", hasValidToken: false };

  it("leaves a local app without a password open", () => {
    expect(decideAccess({ ...base, password: undefined })).toBe("allow");
    expect(decideAccess({ ...base, password: "" })).toBe("allow");
  });

  it("refuses to serve a Vercel deployment that has no password", () => {
    expect(decideAccess({ ...base, password: undefined, onVercel: true })).toBe("setup-required");
    expect(decideAccess({ ...base, password: undefined, onVercel: true, pathname: "/api/img" })).toBe("setup-required");
  });

  it("lets a signed-in reader through", () => {
    expect(decideAccess({ ...base, hasValidToken: true })).toBe("allow");
    expect(decideAccess({ ...base, hasValidToken: true, pathname: "/api/source/search" })).toBe("allow");
  });

  it("sends a signed-out reader to the login page", () => {
    expect(decideAccess(base)).toBe("login");
    expect(decideAccess({ ...base, pathname: "/read" })).toBe("login");
  });

  it("answers signed-out API calls with unauthorized instead of a redirect", () => {
    expect(decideAccess({ ...base, pathname: "/api/source/search" })).toBe("unauthorized");
    expect(decideAccess({ ...base, pathname: "/api/img" })).toBe("unauthorized");
    expect(decideAccess({ ...base, pathname: "/api/repo" })).toBe("unauthorized");
  });

  it("keeps the login page and the install assets reachable while signed out", () => {
    for (const pathname of ["/login", "/api/access", "/manifest.webmanifest", "/icon.svg", "/apple-icon"]) {
      expect(decideAccess({ ...base, pathname })).toBe("allow");
    }
  });

  it("does not treat look-alike paths as public", () => {
    expect(decideAccess({ ...base, pathname: "/login-data" })).toBe("login");
    expect(decideAccess({ ...base, pathname: "/api/access/extra" })).toBe("unauthorized");
    expect(decideAccess({ ...base, pathname: "/api/accessory" })).toBe("unauthorized");
  });
});

describe("the scheduler", () => {
  it("reaches only its own route without the cookie", () => {
    const decide = (pathname: string) => decideAccess({ password: "p", onVercel: true, pathname, hasValidToken: false });
    expect(decide("/api/cron/new-chapters")).toBe("allow");
    expect(decide("/api/cron")).toBe("unauthorized");
    expect(decide("/api/library")).toBe("unauthorized");
    expect(decide("/api/push")).toBe("unauthorized");
  });

  it("proves itself with the secret, and nothing matches when there is none", async () => {
    expect(await bearerMatches("Bearer secret", "secret")).toBe(true);
    expect(await bearerMatches("Bearer other", "secret")).toBe(false);
    expect(await bearerMatches("secret", "secret")).toBe(false);
    expect(await bearerMatches(null, "secret")).toBe(false);
    expect(await bearerMatches("Bearer undefined", undefined)).toBe(false);
    expect(await bearerMatches("Bearer ", "")).toBe(false);
  });
});
