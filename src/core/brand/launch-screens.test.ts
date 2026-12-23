import { afterEach, describe, expect, it, vi } from "vitest";
import { LAUNCH_BOOT_SCRIPT, LAUNCH_INSET_KEY, launchInset } from "./launch-screens";

describe("launchInset", () => {
  it("is the height of the clock bar when the page starts below it", () => {
    expect(launchInset({ screenHeight: 852, pageHeight: 793, safeAreaTop: 0 })).toBe(59);
  });

  it("is zero when the page starts at the top of the screen", () => {
    expect(launchInset({ screenHeight: 852, pageHeight: 793, safeAreaTop: 59 })).toBe(0);
  });

  it("is unknown while the page still reports the height of the whole screen", () => {
    expect(launchInset({ screenHeight: 852, pageHeight: 852, safeAreaTop: 0 })).toBeNull();
  });
});

describe("LAUNCH_BOOT_SCRIPT", () => {
  afterEach(() => vi.unstubAllGlobals());

  function boot(getItem: (key: string) => string | null, standalone = true) {
    const set: Record<string, string> = {};
    vi.stubGlobal("navigator", { standalone });
    vi.stubGlobal("screen", { height: 852 });
    vi.stubGlobal("localStorage", { getItem });
    vi.stubGlobal("document", { documentElement: { style: { setProperty: (name: string, value: string) => (set[name] = value) } } });
    new Function(LAUNCH_BOOT_SCRIPT)();
    return set;
  }

  it("places the mark with the inset kept from the last launch", () => {
    expect(boot((key) => (key === LAUNCH_INSET_KEY ? "59" : null))).toEqual({ "--screen-height": "852px", "--launch-inset": "59px" });
  });

  it("accepts an inset of zero", () => {
    expect(boot(() => "0")["--launch-inset"]).toBe("0px");
  });

  it("leaves the inset to the styles on the first launch or without storage", () => {
    expect(boot(() => null)).toEqual({ "--screen-height": "852px" });
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(boot(blocked)).toEqual({ "--screen-height": "852px" });
  });

  it("does nothing outside the installed app", () => {
    expect(boot(() => "59", false)).toEqual({});
  });
});
